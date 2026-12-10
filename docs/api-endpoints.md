# API Endpoints

## Table of Contents

### Single Document

- [Document](#document)
  - [Retrieve](#retrieve)
- [Resolve](#resolve)

### Search and Helpers

- [Auto Complete](#auto-complete)
- [Facets](#facets)
- [Related List](#related-list)
- [Translate](#translate)
- [AI Translate](#ai-translate)
- [Search](#search)
- [Search Estimate](#search-estimate)
- [Search Will Match](#search-will-match)

### Configuration

- [Search Info](#search-info)
- [Advanced Search Config](#advanced-search-config)

### System

- [Stats](#stats)
- [Version Info](#version-info)
- [Health](#health)
- [_info](#_info)

---

## Document

### Retrieve

Returns a JSON document for a single entity. If no `profile` is specified in the request,
the response includes [HAL links](./hal-links.md) based on the entity type.

- URL: /data/:type/:uuid
- Method: GET
- Path parameters:
  - type: the entity type segment of the URI, such as "object", "digital", "person", "group", "place", "concept", "text", "visual", "set", or "activity"
  - uuid: the entity's UUID
  - Together they form the URI of the entity data, along with the scheme, host, and "/data/".
    - Example: type "object" and uuid "fbe069b3-4d30-4406-a4a0-47303d4fae22" form the URI "https://lux.collections.yale.edu/data/object/fbe069b3-4d30-4406-a4a0-47303d4fae22"

- Query parameters:

  - profile : (optional) if specified, the response contains filtered (smaller) results.
  - lang: (optional) language. default: "en"

- Response: A Linked Art document

- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#read-document) for detailed descriptions of parameters and responses.

- Example: https://lux.collections.yale.edu/data/object/fbe069b3-4d30-4406-a4a0-47303d4fae22

## Resolve
Finds the record that has the given identifier and redirects to its page in LUX. Lets a unit link to a LUX record using the unit's own identifier, such as an accession or call number.

- URL: /api/resolve/:scope/:unit/:identifier
- Method: GET
- Path parameters:
  - scope - the type of record to find. One of:
    - objects - items
    - works - works
  - unit - the unit responsible for the record. One of: lml, pmc, ycba, ypm, yuag, yul
  - identifier - the record's identifier
- Query parameters: None
- Response:
  - If exactly one record has the identifier, a redirect (302) to that record's page (`/view/...`).
  - If more than one record has the identifier, the search is narrowed to records from the unit: objects curated by the unit, or works carried by objects curated by the unit. If exactly one remains, a redirect to its page.
  - Otherwise, a JSON error:
    - 400 - the scope or unit is not valid, or the identifier and unit still match more than one record
    - 404 - no record matches
- Example: https://lux.collections.yale.edu/api/resolve/objects/yuag/2008.19.918 (redirects to the object in the [Retrieve](#retrieve) example)

## Auto Complete
Returns entities whose names match the text typed so far, for a given search term.

- URL: /api/auto-complete
- Method: GET
- Path parameters: None
- Query parameters:
  - Required:
    - text - the text to match
    - context - the search term to match against, in the form `scope.term` (for example, `item.material`)
  - Optional:
    - fullyHonorContext - default: true
    - onlyMatchOnPrimaryNames - default: true
    - onlyReturnPrimaryNames - default: false
    - page - default: 1
    - pageLength - default: 10
    - filterIndex - default: 0
    - previouslyFiltered - default: 1
    - timeoutInMilliseconds - default: 0
- NOTE: this is a an experimental endpoint, and is not currently used by LUX in production
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#auto-complete) for detailed descriptions of input parameters and responses.
- Example: https://lux.collections.yale.edu/api/auto-complete?text=oil&context=item.material

## Facets
Provides facets.

- URL: /api/facets/:scope
- Method: GET
- Path parameters:
  - scope - the search scope, such as item, work, agent, place, concept, event, or set
- Query parameters:
  - Required:
    - name - the name of the facet
  - Optional:
    - q - query in JSON search format defined by the backend
    - page, pageLength, sort
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#facets) for detailed description of parameters and responses.
- Example: https://lux.collections.yale.edu/api/facets/item?name=responsibleUnits&q=%7B%22_scope%22%3A%22item%22%2C%22text%22%3A%22warhol%22%2C%22_lang%22%3A%22en%22%7D

## Related List
Returns items related to the specified entity (document).

- URL: /api/related-list/:scope
- Method: GET
- Path parameters:
  - scope - the search scope of the related entities to return, such as agent, concept, event, or place
- Query parameters:
  - Required: name, uri
  - Optional: page, pageLength, filterResults, relationshipsPerRelation
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#related-list) for detailed descriptions of parameters and responses.
- Example: https://lux.collections.yale.edu/api/related-list/agent?name=relatedToAgent&uri=https%3A%2F%2Flux.collections.yale.edu%2Fdata%2Fperson%2F66049111-383e-4526-9632-2e9b6b6302dd

## Translate
Translates search string to LUX JSON search grammar.

- URL: /api/translate/:scope
- Method: GET
- Path parameters:
  - scope - the search scope, such as item, work, agent, place, concept, event, or set
- Query parameters: q (required)
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#translate) for details.
- Example: https://lux.collections.yale.edu/api/translate/agent?q=andy%20warhol

## AI Translate
Translates a natural language search request into LUX JSON search grammar using generative AI. Can also revise a previous query based on a follow-up request.

- URL: /api/ai-translate
- Method: GET
- Path parameters: None
- Query parameters:
  - Required:
    - q - the natural language search request. When `prevQuery` is given, this is the requested change to that query (for example, "only show paintings").
  - Optional:
    - prevQuery - a previous query in LUX JSON search grammar to revise
- Response: an array of query options. Each option contains:
  - query - the query in LUX JSON search grammar, including its `_scope`
  - natural - a natural language description of the query
  - parsed - (included only when the AI model returns it) how the request was interpreted
- NOTE: this endpoint is only enabled when the `GCP_PROJECT_ID` and `GOOGLE_APPLICATION_CREDENTIALS` environment variables are set. Otherwise, it returns 404 with the message "AI translation is not enabled".
- Example: https://lux.collections.yale.edu/api/ai-translate?q=paintings%20by%20andy%20warhol

## Search
The primary means to search LUX's backend.

- URL: /api/search/:scope
- Method: GET
- Path parameters:
  - scope - the search scope, such as item, work, agent, place, concept, event, set, or multi (multiple scopes)
- Query parameters:
  - Required:
    - q - query in JSON search format defined by the backend
  - Optional: page, pageLength, pageWith, sort, filterResults
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#search) for detailed descriptions of parameters and responses.
- Example: https://lux.collections.yale.edu/api/search/item?q=%7B%22AND%22%3A%5B%7B%22text%22%3A%22any%22%2C%22_lang%22%3A%22en%22%7D%2C%7B%22text%22%3A%22warhol%22%2C%22_lang%22%3A%22en%22%7D%5D%7D&page=1

## Search Estimate
Returns estimated number of results for a search.

- URL: /api/search-estimate/:scope
- Method: GET
- Path parameters:
  - scope - the search scope, such as item, work, agent, place, concept, event, or set
- Query parameters: q (required)
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#search-estimate) for detailed descriptions of parameters and responses.
- Example: https://lux.collections.yale.edu/api/search-estimate/item?q=%7B%22_scope%22%3A%22item%22%2C%22carries%22%3A%7B%22id%22%3A%22https%3A%2F%2Flux.collections.yale.edu%2Fdata%2Ftext%2F036a0146-fbd8-4c0b-9c05-6e47d3d3e824%22%7D%7D

## Search Will Match
Tells whether a search will return at least one result. More efficient than `search-estimate` for this purpose.

- URL: /api/search-will-match
- Method: GET
- Query parameters: q (required)
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#search-will-match) for details of parameters and responses.
- Example:  https://lux.collections.yale.edu/api/search-will-match?q=%7B%22_scope%22%3A%22item%22%2C%22carries%22%3A%7B%22id%22%3A%22https%3A%2F%2Flux.collections.yale.edu%2Fdata%2Ftext%2F036a0146-fbd8-4c0b-9c05-6e47d3d3e824%22%7D%7D

## Search Info
Returns search scopes and terms information.

- URL: /api/search-info
- Method: GET
- Query parameters: None
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#search-info) for details.
- Example: https://lux.collections.yale.edu/api/search-info

## Advanced Search Config
Returns configurations that inform the frontend to build the advanced search UI, such as search fields, labels, and help text.
- URL: /api/advanced-search-config
- Method: GET
- Query parameters: None
- See the [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#advanced-search-configuration) for detailed descriptions of output format.
- Example: https://lux.collections.yale.edu/api/advanced-search-config

## Stats
Returns number of records per context, in the form of estimates.

- URL: /api/stats
- Method: GET
- Query parameters: None
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#stats) for details of responses.
- Example: https://lux.collections.yale.edu/api/stats

## Version Info
Returns the current versions of the backend code, data, and MarkLogic server, and the name of the content database in use.

- URL: /api/version-info
- Method: GET
- Path parameters: None
- Query parameters: None
- Response:
  ```json
  {
    "codeVersion": "v1.42.0-6-g89577f6",
    "dataVersion": "2025-06-21T04:19:28.635285",
    "mlVersion": "11.3.1",
    "databaseName": "lux-content"
  }
  ```
- See [backend documentation](https://github.com/project-lux/lux-marklogic/blob/main/docs/lux-backend-api-usage.md#version-info) for details.
- Example: https://lux.collections.yale.edu/api/version-info

## Health
Health check function that can be called, e.g., by the AWS load balancer.

- URL: /health
- Method: GET
- Query parameters: None
- Example: https://lux.collections.yale.edu/health
- Response:
  ```json
  {
    "status": "ok"
  }
  ```

## _info
Provides selected information on middle tier configuration and resource status.

- URL: /api/_info
- Method: GET
- Query parameters: None
- Example: https://lux.collections.yale.edu/api/_info
