import { hrtime } from 'node:process'
import cors from 'cors'
import express from 'express'
import compression from 'compression'

import env from '../config/env.js'
import HalLinksBuilder from '../lib/hal-links-builder.js'
import * as log from '../lib/log.js'
import MLProxy from '../lib/ml-proxy.js'
import { getNumArg, replaceStringsInObject } from '../lib/util.js'
import { transformEntityDoc, translateQuery } from '../lib/data-transform.js'
import searchScopes from '../lib/scopes.js'
import {
  getSecondaryResolveQuery, ResolveError, validScopes as validResolveScopes,
  validUnits as validResolveUnits,
} from '../lib/resolve.js'
import { relayAndForget } from '../lib/middleware/relay-and-forget.js'
import AiUtility from '../lib/ai/ai-utility.js'
import DisabledError from '../lib/disabled-error.js'
import { belongsToAltRoute } from '../lib/util.js'

import json from '../package.json' with {type: "json"}

/**
 * Coerce a status code from an error into one Express 5's res.status() will
 * accept. Express 5 throws on anything that isn't an integer in 100-999
 * (Express 4 only warned), and since handleError runs in un-awaited .catch()
 * blocks, that throw would become an unhandled rejection and kill the process.
 * Numeric strings such as "502" are converted, as Express 4 effectively did.
 * Anything else, or a non-error code (outside 400-599), becomes 500.
 *
 * @param {*} statusCode - raw status code from the error
 * @returns {number} a valid HTTP error status code
 */
const normalizeStatusCode = (statusCode) => {
  const code = typeof statusCode === 'string' && /^\s*\d+\s*$/.test(statusCode)
    ? Number(statusCode)
    : statusCode
  if (Number.isInteger(code) && code >= 400 && code <= 599) {
    return code
  }
  log.error(`Invalid error status code ${JSON.stringify(statusCode)}; using 500`)
  return 500
}

/**
 * Create error response based on the error object passed in and send it
 * to client.
 *
 * @param {Error} err - error caught by a try...catch block.
 * @params {string} defaultMessage - error messge to prepend if err is not
 *   determined to originate from MarkLogic proxy.
 * @params {object} res - the current response object for Express handler
 */
const handleError = (err, defaultMessage, res) => {
  const parsed = MLProxy.parseError(err)
  let { statusCode, errorMessage } = parsed

  if (statusCode === 0) {
    statusCode = 500
    errorMessage = defaultMessage
  } else {
    statusCode = normalizeStatusCode(statusCode)
  }

  log.error(`${defaultMessage} - ${errorMessage}`)

  const result = {
    statusCode,
    errorMessage,
  }

  res.status(statusCode).json(result)
  return result
}

class App {
  constructor(config) {
    this.port = config.port // port on which the Express app listens
    this.mlProxy = config.mlProxy
    this.mlProxy2 = config.mlProxy2 || null
    this.ai = config.ai
    this.searchUriHost = env.searchUriHost || 'https://lux.collections.yale.edu'
    this.resultUriHost = env.resultUriHost || null
  }

  run() {
    const { port } = this
    const exp = express()
    exp.use(cors())
    exp.use(express.json({ limit: '2mb' }))
    exp.use(express.static('public'))
    exp.use(relayAndForget)
    exp.use(compression())

    exp.options('/{*splat}', (req, res) => {
      res.header('Access-Control-Allow-Origin', '*')
      res.header('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS')
      res.sendStatus(200)
    })

    // Routes
    exp.get('/api/advanced-search-config', this.handleAdvancedSearchConfig.bind(this))
    exp.get('/api/ai-translate', this.handleAiTranslate.bind(this))
    exp.get('/api/auto-complete', this.handleAutoComplete.bind(this))
    exp.get('/api/facets/:scope', this.handleFacets.bind(this))
    exp.get('/api/related-list/:scope', this.handleRelatedList.bind(this))
    exp.get('/api/resolve/:scope/:unit/:identifier', this.handleResolve.bind(this))
    exp.get('/api/search/:scope', this.handleSearch.bind(this))
    exp.get('/api/search-estimate/:scope', this.handleSearchEstimate.bind(this))
    exp.get('/api/search-info', this.handleSearchInfo.bind(this))
    exp.get('/api/search-will-match', this.handleSearchWillMatch.bind(this))
    exp.get('/api/stats', this.handleStats.bind(this))
    exp.get('/api/translate/:scope', this.handleTranslate.bind(this))
    exp.get('/api/version-info', this.handleVersionInfo.bind(this))

    exp.get('/data/:type/:uuid', this.handleGetDocument.bind(this))

    exp.get('/health', (req, res) => {
      res.status(200).json({
        status: 'ok',
      })
    })
    exp.get('/api/_info', App._handleInfo)

    // Final error handler. Express 5 forwards errors thrown or rejected in
    // async route handlers (e.g. URIError from decodeURIComponent on a
    // malformed query string) to error middleware. Without this, Express's
    // default handler responds with an HTML page that can include the stack
    // trace. Must be registered after all routes and keep 4 parameters.
    // eslint-disable-next-line no-unused-vars
    exp.use((err, req, res, next) => {
      if (res.headersSent) {
        // Response already started; let Express close the connection.
        return next(err)
      }
      if (err instanceof URIError && err.statusCode === undefined) {
        // Malformed percent-encoding in the request is a client error.
        err.statusCode = 400
      }
      const errorCopy = handleError(err, `unhandled error for ${req.method} ${req.url}`, res)
      log.logResult(req, null, 0n, errorCopy)
    })

    exp.listen(port, (err) => {
      // Express 5 passes server startup errors (e.g. EADDRINUSE) to this
      // callback instead of letting them crash the process. Rethrow so the
      // process exits and gets restarted, matching Express 4 behavior.
      if (err) {
        log.error(`Failed to listen on port ${port}: ${err.message}`)
        throw err
      }
      log.info(`Listening on port ${port}`)
    })
  }

  buildUri(type, uuid) {
    return `${this.searchUriHost}/data/${type}/${uuid}`
  }

  getMLProxy(req) {
    return belongsToAltRoute(req) ? this.mlProxy2 : this.mlProxy
  }

  async handleAdvancedSearchConfig(req, res) {
    const start = hrtime.bigint()
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.advancedSearchConfig()
      .then(result => {
        res.status(200).json(replaceStringsInObject(
          result,
          this.searchUriHost,
          this.resultUriHost,
        ))
      })
      .catch(err => {
        errorCopy = handleError(
          err,
          'failed to retrieve advanced search config',
          res
        )
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleAiTranslate(req, res) {
    const start = hrtime.bigint()
    if(!env.aiEnabled) {
      const errorCopy = handleError(new DisabledError('AI translation is not enabled'), 'Returning 404', res)
      log.logResult(req, null, hrtime.bigint() - start, errorCopy)
    } else {
      const qstr = decodeURIComponent(req.query.q)
      const mlProxy = await this.getMLProxy(req)
      const prevQuery = req.query.prevQuery ? decodeURIComponent(req.query.prevQuery) : undefined
      let errorCopy = {}
      this.ai.aiTranslate(qstr, mlProxy, prevQuery)
        .then(result => {
          res.status(200).json(replaceStringsInObject(
            result,
            this.searchUriHost,
            this.resultUriHost,
          ))
        })
        .catch(err => {
          errorCopy = handleError(err, `failed to ai translate query '${qstr}'`, res)
        })
        .finally(() => {
          log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
         })
    }
  }
  
  async handleAutoComplete(req, res) {
    const start = hrtime.bigint()
    const q = req.query
    const text = q.text || ''
    const context = q.context || ''
    const fullyHonorContext = q.fullyHonorContext !== 'false'
    const onlyMatchOnPrimaryNames = q.onlyMatchOnPrimaryNames !== 'false'
    const onlyReturnPrimaryNames = q.onlyReturnPrimaryNames === 'true'
    const page = parseInt(q.page, 10) > 0 ? q.page : 1
    const pageLength = parseInt(q.pageLength, 10) > 0 ? q.pageLength : 10
    const filterIndex = parseInt(q.filterIndex, 10) >= 0 ? q.filterIndex : 0
    const previouslyFiltered = parseInt(q.previouslyFiltered, 10) >= 0 ? q.previouslyFiltered : 1
    const timeoutInMilliseconds = parseInt(q.timeoutInMilliseconds, 10) >= 0
      ? q.timeoutInMilliseconds : 0
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.autoComplete(
      text,
      context,
      fullyHonorContext,
      onlyMatchOnPrimaryNames,
      onlyReturnPrimaryNames,
      page,
      pageLength,
      filterIndex,
      previouslyFiltered,
      timeoutInMilliseconds,
    ).then(result => res.status(200).json(result)).catch(
      (err) => {
        errorCopy = handleError(err, 'failed autocomplete', res)
      },
    ).finally(() => {
      log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
    })
  }

  async handleGetDocument(req, res) {
    const start = hrtime.bigint()
    const { type, uuid } = req.params
    const uri = this.buildUri(type, uuid)
    const { profile, lang } = req.query
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.getDocument(uri, profile || null, lang || null)
      .then(async doc => {
        if (doc == null) {
          res.status(404).json(null)
        } else {
          let links = null
          if (!profile) {
            //HAL links use search-will-match, use the mlProxy for that kind of request:
            const halProxy = await this.getMLProxy({url: '/api/search-will-match'})
            // Create HAL links only when no profile has been requested
            const linksBuilder = new HalLinksBuilder(halProxy)
            links = await linksBuilder.getLinks(doc)
          }
          const doc2 = transformEntityDoc(
            doc,
            this.searchUriHost,
            this.resultUriHost,
            links,
          )
          res.status(200).json(doc2)
        }
      })
      .catch(err => {
        errorCopy = handleError(err, `failed to get doc for ${req.url}`, res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleFacets(req, res) {
    const start = hrtime.bigint()
    const { scope } = req.params
    const {
      name,
      q,
      page,
      pageLength,
      sort,
    } = req.query
    const qstr = translateQuery(q || '')
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.facets(name, qstr, scope, page, pageLength, sort)
      .then(result => {
        res.status(200).json(replaceStringsInObject(
          result,
          this.searchUriHost,
          this.resultUriHost,
        ))
      })
      .catch(err => {
        errorCopy = handleError(err, `failed to get facets for ${q}`, res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleRelatedList(req, res) {
    const start = hrtime.bigint()
    const searchScopeName = req.params.scope || ''
    const relatedListName = req.query.name || ''
    const uri = translateQuery(req.query.uri || '')
    const page = getNumArg(req.query.page, 1)
    const pageLength = getNumArg(req.query.pageLength, null)
    const filterResults = req.query.filterResults !== 'false' // default to true
    const relationshipsPerRelation = getNumArg(
      req.query.relationshipsPerRelation,
      null,
    )
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.relatedList({
      searchScopeName,
      relatedListName,
      uri,
      page,
      pageLength,
      filterResults,
      relationshipsPerRelation,
    })
      .then(result => {
        res.status(200).json(replaceStringsInObject(
          result,
          this.searchUriHost,
          this.resultUriHost,
        ))
      })
      .catch(err => {
        errorCopy = handleError(err, `failed get related list ${searchScopeName}, ${relatedListName}, ${uri}, ${page}, ${pageLength}, ${filterResults}, ${relationshipsPerRelation}`, res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleResolve(req, res) {
    const start = hrtime.bigint()
    const { scope, unit, identifier } = req.params
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    try {
      if (!validResolveScopes.includes(scope)) {
        throw new ResolveError(`Scope must be one of: ${validResolveScopes.join(', ')}`, 400)
      }
      if (!validResolveUnits.includes(unit)) {
        throw new ResolveError(`Unit must be one of: ${validResolveUnits.join(', ')}`, 400)
      }

      const searchScope = searchScopes[scope]
      if (!searchScope) {
        throw new ResolveError(`There is no search scope mapping for ${scope}`, 500)
      }
      // first try just doing a search with identifier
      let searchCriteria = { identifier }
      mlProxy.search({
        searchCriteria,
        searchScope,
        page: 1,
        pageLength: 2,
      }).then(result => {
        if (result.orderedItems) {
          if (result.orderedItems.length > 1) {
            // If there is more than one result, try to find a unique result
            // by including the unit in the query
            searchCriteria = getSecondaryResolveQuery(scope, unit, identifier)
            mlProxy.search({
              searchCriteria,
              searchScope,
              page: 1,
              pageLength: 2,
            }).then(secondaryResult => {
              if (secondaryResult.orderedItems) {
                if (secondaryResult.orderedItems.length > 1) {
                // After attempting to narrow results by unit, there is still no unique record
                  throw new ResolveError(`Identifier '${identifier}' and unit '${unit}' do not resolve to a unique record`, 400)
                } else if (secondaryResult.orderedItems.length === 1) {
                // we found a unique result, send a redirect to that record
                  res.redirect(secondaryResult.orderedItems[0].id
                      .replace(this.searchUriHost, this.resultUriHost)
                      .replace('data', 'view'))
                } else {
                // If the length of orderedItems is 0, there are no results
                  throw new ResolveError(`No results for identifier '${identifier}' and unit '${unit}'`, 404)
                }
              } else {
              // If the response doesn't contain orderedItems property, it is invalid
                throw new ResolveError('Invalid response', 500)
              }
            }).catch(err => {
              errorCopy = handleError(
                err,
                `failed resolve for ${scope}, ${unit}, ${identifier}`,
                res,
              )
            }).finally(() => {
              log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
            })
          } else if (result.orderedItems.length === 1) {
          // we found a unique result, send a redirect to that record
            res.redirect(result.orderedItems[0].id
                .replace(this.searchUriHost, this.resultUriHost)
                .replace('data', 'view'))
          } else {
          // If the length of orderedItems is 0, there are no results
            throw new ResolveError(`No results for identifier '${identifier}' and unit '${unit}'`, 404)
          }
        } else {
        // If the response doesn't contain orderedItems property, it is invalid
          throw new ResolveError('Invalid response', 500)
        }
      }).catch(err => {
        errorCopy = handleError(
          err,
          `failed resolve for ${scope}, ${unit}, ${identifier}`,
          res
        )
      }).finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
    } catch (err) {
      errorCopy = handleError(err, `failed resolve for ${scope}, ${unit}, ${identifier}`, res)
    } finally {
      log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
    }
  }

  async handleSearch(req, res) {
    const start = hrtime.bigint()
    const searchCriteria = decodeURIComponent(translateQuery(req.query.q))
    const searchScope = req.params.scope || ''
    const page = req.query.page || 1
    const pageLength = req.query.pageLength || 20
    const pageWith = req.query.pageWith || ''
    const sortDelimitedStr = req.query.sort || ''
    const filterResults = req.query.filterResults !== 'false' // default to true
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.search({
      searchCriteria,
      searchScope,
      page,
      pageLength,
      pageWith,
      sortDelimitedStr,
      filterResults,
    })
      .then(result => {
        res.status(200).json(replaceStringsInObject(
          result,
          this.searchUriHost,
          this.resultUriHost,
        ))
      })
      .catch(err => {
        errorCopy = handleError(err, `failed search for ${searchCriteria}`, res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleSearchEstimate(req, res) {
    const start = hrtime.bigint()
    const scope = req.params.scope || ''
    const qstr = translateQuery(req.query.q || '')
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.searchEstimate(qstr, scope)
      .then(result => {
        res.status(200).json(replaceStringsInObject(
          result,
          this.searchUriHost,
          this.resultUriHost,
        ))
      })
      .catch(err => {
        errorCopy = handleError(err, `failed search estimate for ${qstr}`, res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleSearchInfo(req, res) {
    const start = hrtime.bigint()
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.searchInfo()
      .then(result => res.status(200).json(result))
      .catch(err => {
        errorCopy = handleError(err, 'failed to retrieve search info', res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleSearchWillMatch(req, res) {
    const start = hrtime.bigint()
    const qstr = translateQuery(req.query.q || '')
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.searchWillMatch(qstr)
      .then(result => {
        res.status(200).json(replaceStringsInObject(
          result,
          this.searchUriHost,
          this.resultUriHost,
        ))
      })
      .catch(err => {
        errorCopy = handleError(err, `failed match for ${qstr}`, res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleStats(req, res) {
    const start = hrtime.bigint()
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.stats()
      .then(result => {
        res.status(200).json(result)
      })
      .catch(err => {
        errorCopy = handleError(err, 'failed stats', res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleTranslate(req, res) {
    const start = hrtime.bigint()
    const qstr = decodeURIComponent(req.query.q)
    const scope = req.params.scope || ''
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}
    mlProxy.translate(
      qstr,
      scope,
    )
      .then(result => {
        res.status(200).json(replaceStringsInObject(
          result,
          this.searchUriHost,
          this.resultUriHost,
        ))
      })
      .catch(err => {
        errorCopy = handleError(err, `failed to translate query '${qstr}' and scope '${scope}'`, res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  async handleVersionInfo(req, res) {
    const start = hrtime.bigint()
    const mlProxy = await this.getMLProxy(req)
    let errorCopy = {}

    mlProxy.versionInfo()
      .then(result => {
        res.status(200).json(result)
      })
      .catch(err => {
        errorCopy = handleError(err, 'failed versionInfo', res)
      })
      .finally(() => {
        log.logResult(req, mlProxy.username, hrtime.bigint() - start, errorCopy)
      })
  }

  static _handleInfo = (req, res) => {
    const memUsage = process.memoryUsage()
    res.status(200).json({
      version: env.version,
      backend: `${env.mlHost}:${env.mlPort}`,
      backendAlt: `${env.mlHost}:${env.mlPort2}`,
      altRouteTypes: Object.keys(env.altRouteKeyMap),
      numInstances: env.numInstances,
      relayTargets: env.relayAndForgetTargets,
      mem: memUsage,
      rsrc: process.resourceUsage(),
      node: process.version,
      arch: process.arch,
      platform: process.platform,
      pid: process.pid,
    })
  }
}

function newAppWithDigestAuth() {
  console.log('newAppWithDigestAuth mlHost:', env.mlHost)
  const mlProxy = new MLProxy().initDigestAuth({
    host: env.mlHost,
    port: env.mlPort,
    user: env.mlUser,
    password: env.mlPass,
    authType: env.mlAuthType,
    ssl: env.mlSsl,
  })
  const mlProxy2 = new MLProxy().initDigestAuth({
    host: env.mlHost,
    port: env.mlPort2,
    user: env.mlUser,
    password: env.mlPass,
    authType: env.mlAuthType,
    ssl: env.mlSsl,
  })
  const ai = env.aiEnabled ? new AiUtility() : null
  const app = new App({
    port: env.appPort,
    mlProxy,
    mlProxy2,
    ai,
  })
  return app
}

async function newApp() {
  return newAppWithDigestAuth()
}

export default newApp
