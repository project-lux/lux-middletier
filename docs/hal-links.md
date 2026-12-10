# HAL Links

For requests for a full document (i.e., no profile specified), Middle Tier appends a set of
HAL ([Hypertext Application Language](https://en.wikipedia.org/wiki/Hypertext_Application_Language))
links to make it easier for users/clients to identify the query needed to get data
that are related to the entity.

The set of HAL links are appended as the root of the JSON document in the
following form:
```
{
  "_links": {
  "self": {
    "href": "{URL of this document}",
  },
  "lux:{name of relation}": {
    "href": "{URL of query for relation}",
    "_estimate": {estimated number of results}
  },
  "lux:{name of another relation}": {
    "href": "{URL of query for relation}",
    "_estimate": {estimated number of results}
  },
  ...
}
```

## HAL links for items

- `lux:itemArchive` - archives (sets) containing the item
- `lux:itemCurrentHierarchyPage` - the page of the archive hierarchy that contains the item: the items and sets in the same archive as the item, in archive order
- `lux:itemDepartment` - departments (agents) that curated the item
- `lux:itemEvents` - events that used the item
- `lux:itemUnit` - units responsible for the item
- `lux:itemWorksAbout` - works about the item

## HAL links for works

- `lux:workCarriedBy` - items carrying the work
- `lux:workContainedWorks` - works that contain the work
- `lux:workIncludedWorks` - works that are part of the work
- `lux:workWorksAbout` - works about the work

## HAL links for sets

A set is also a work, so set documents can include the work links `lux:workCarriedBy` and `lux:workWorksAbout`.

- `lux:objectOrSetMemberOfSet` - items and sets that are members of the set, in archive order
- `lux:setCurrentHierarchyPage` - the page of the archive hierarchy that contains the set: the set and the other items and sets in the same archive, in archive order
- `lux:setDepartment` - departments (agent) that curated the set
- `lux:setEvents` - events that used the set
- `lux:setIncludedItems` - items in the set
- `lux:setItemEncounteredTime` - dates of encounter of the items in the set
- `lux:setItemMadeTime` - dates of production of the items in the set
- `lux:setItemsWithImages` - items with digital images in the set, including items in sets nested up to three levels below it. Only included for archives.
- `lux:setItemTypes` - types of items in the set
- `lux:setUnit` - units responsible for the set
- `lux:workCarriedBy` - items carrying the set
- `lux:workWorksAbout` - works about the set

## HAL links for agents

- `lux:agentAgentMemberOf` - agents that are member of the group (agent)
- `lux:agentCreatedPublishedInfluencedSet` - sets that were created, published, or influenced by the agent
- `lux:agentCreatedPublishedInfluencedWork` - works that were created, published, or influenced by the agent
- `lux:agentEventsCarriedOut` - events carried out by the agent
- `lux:agentEventsUsingProducedObjects` - events that used sets containing items produced by the agent
- `lux:agentFoundedByAgent` - agents founded by the agent
- `lux:agentInfluencedConcepts` - concepts that were influenced by the agent
- `lux:agentInfluencedItemsTime` - dates of production of items whose production was influenced by the agent
- `lux:agentInfluencedWorksTime` - dates of creation of works whose creation was influenced by the agent
- `lux:agentItemEncounteredTime` - dates that the agent encountered items
- `lux:agentItemMadeTime` - dates that the agent produced items
- `lux:agentMadeDiscoveredInfluencedItem` - items produced, encountered, or influenced by the agent
- `lux:agentRelatedAgents` - agents that are related to the agent
- `lux:agentRelatedConcepts` - concepts that are related to the agent
- `lux:agentRelatedEvents` - events that are related to the agent
- `lux:agentRelatedItemTypes` - types of items produced by the agent
- `lux:agentRelatedMaterials` - materials used for items produced by the agent
- `lux:agentRelatedPlaces` - places related the agent
- `lux:agentRelatedSubjects` - subjects related to the agent
- `lux:agentRelatedWorkTypes` - types of works created by the agent
- `lux:agentSetAboutTime` - dates of creation or publication of sets about the agent
- `lux:agentSetCreatedTime` - dates of creation of sets created, published, or influenced by the agent
- `lux:agentSetPublishedTime` - dates of publication of sets created, published, or influenced by the agent
- `lux:agentSetTypes` - types of sets about, created by, or published by the agent
- `lux:agentWorkAbout` - works about the agent
- `lux:agentWorkAboutTime` - dates of creation or publication of works about the agent
- `lux:agentWorkCreatedTime` - dates of creation of works by the agent
- `lux:agentWorkPublishedTime` - dates of publication of works by the agent
- `lux:departmentItems`- items curated by the group (agent)
- `lux:setAboutAgent` - sets about the agent

## HAL links for concepts

- `lux:conceptChildren` - sub-concepts (children of concept)
- `lux:conceptInfluencedConcepts` - concepts influenced by the concept
- `lux:conceptItemEncounteredTime` - dates of encounter of items of the type (concept) or material (concept)
- `lux:conceptItemMadeTime` - dates of production of items of the type (concept) or material (concept)
- `lux:conceptItemTypes` - types of items of the type (concept) or material (concept)
- `lux:conceptRelatedAgents` - agents related to the concept
- `lux:conceptRelatedConcepts` - concepts related to the concept
- `lux:conceptRelatedItems` - items related to the concept
- `lux:conceptRelatedPlaces` - places related to the concept
- `lux:conceptRelatedSets` - sets classified as the concept (or as a concept it influenced), or about the concept
- `lux:conceptRelatedWorks` - works related to the concept
- `lux:conceptWorkCreatedTime` - creation dates of works related to the concept
- `lux:conceptWorkPublishedTime` - publication dates of works related to the concept
- `lux:conceptWorkTypes` - types of works related to the concept
- `lux:genderForAgent` - agents with the gender (concept)
- `lux:nationalityForAgent` - agents with the nationality (concept)
- `lux:occupationForAgent` - agents with the occupation (concept)
- `lux:typeForAgent` - agents classified as the type (concept)
- `lux:typeForEvent` - events classified as the type (concept)
- `lux:typeForPlace` - places classified as the type (concept)

## HAL links for places

- `lux:placeActiveAgent` - agents active at the place
- `lux:placeBornAgent` - agents born at the place
- `lux:placeCreatedPublishedWork` - works created or published at the place
- `lux:placeDepictedAgentsFromRelatedWorks` - agents depicted by works related to the place
- `lux:placeDiedAgent` - agents that died at the place
- `lux:placeEvents` - events that happened at the place
- `lux:placeInfluencedConcepts` - concepts influenced by the place
- `lux:placeItemEncounteredTime` - dates of encounter of items encountered at the place
- `lux:placeItemMadeTime` - dates of production of items produced at the place
- `lux:placeItemTypes` - types of items produced at the place
- `lux:placeMadeDiscoveredItem` - items produced or encountered at the place
- `lux:placeParts` - parts (places) of the place
- `lux:placeRelatedAgents` - agents related to the place
- `lux:placeRelatedConcepts` - concepts related to the place
- `lux:placeRelatedPlaces` - places related to the place
- `lux:placeSetAboutTime` - dates of creation or publication of sets about the place
- `lux:placeSetTypes` - types of sets about, created at, or published at the place
- `lux:placeWorkAbout` - works about the place
- `lux:placeWorkAboutTime` - dates of creation or publication of works about the place
- `lux:placeWorkCreatedTime` - dates of creation of works created at the place
- `lux:placeWorkPublishedTime` - dates of publication of works published at the place
- `lux:placeWorkTypes` - types of works related to the place
- `lux:setAboutPlace` - sets about the place
- `lux:setCreatedAtPlace` - sets created at the place

## HAL links for events

- `lux:eventCausedWorks` - works whose creation was caused by the event
- `lux:eventConceptsInfluencedBy` - concepts influenced by the event
- `lux:eventIncludedItems` - items used for the event
- `lux:eventItemIncludedTime` - dates of production of items used for the event
- `lux:eventItemMaterials` - materials of items used for the event
- `lux:eventObjectTypesAbout` - types of items carrying works about the event
- `lux:eventObjectTypesUsed` - types of items used for the event
- `lux:eventRelatedAgents` - agents related to the event
- `lux:eventRelatedConcepts` - concepts related to the event
- `lux:eventRelatedPlaces` - places related to the event
- `lux:eventSetsAboutTime` - dates of creation or publication of sets about the event
- `lux:eventSetsCausedByTime` - dates of creation or publication of sets whose creation was caused by the event
- `lux:eventSetTypes` - types of sets about the event or whose creation was caused by the event
- `lux:eventWorksAbout` - works about the event
- `lux:eventWorksAboutTime` - dates of creation or publication of works about the event
- `lux:eventWorksCausedByTime` - dates of creation or publication of works whose creation was caused by the event
- `lux:eventWorkTypesAbout` - types of works about the event
- `lux:eventWorkTypesUsed` - types of works carried by items used for the event
- `lux:setAboutEvent` - sets about the event
- `lux:setCausedByEvent` - sets whose creation was caused by the event
