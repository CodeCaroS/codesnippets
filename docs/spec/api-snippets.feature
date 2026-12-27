Feature: Snippet API
  All paths are relative to "/api/v1".

  Background:
    Given the API is running

  @op-createSnippet
  Scenario: Create a snippet
    When I send "POST" "/snippets" with:
      """
      {"title":" Counter ","html":"<b>0</b>","css":"b{}","javascript":"1","category":"UI","description":"Counts","sourceUrl":" https://example.com "}
      """
    Then the status is 201
    And the response header "ETag" is present
    And the response field "data.title" is "Counter"
    And the response field "data.html" is "<b>0</b>"
    And the response field "data.css" is "b{}"
    And the response field "data.javascript" is "1"
    And the response field "data.category" is "UI"
    And the response field "data.description" is "Counts"
    And the response field "data.sourceUrl" is "https://example.com"
    And the response field "data.favorite" is "false"
    And the response field "data.archived" is "false"

  @op-createSnippet
  Scenario: Create a snippet with a title only
    When I send "POST" "/snippets" with:
      """
      {"title":"Minimal"}
      """
    Then the status is 201
    And the response field "data.html" is ""
    And the response field "data.tags" equals:
      """
      []
      """

  @op-createSnippet
  Scenario Outline: Reject invalid input
    When I create a snippet whose "<field>" is '<value>'
    Then the status is 400
    And the error code is "VALIDATION_ERROR"
    And the library is ""

    Examples:
      | field       | value                        |
      | title       |                              |
      | title       | x*501                        |
      | description | x*20001                      |
      | sourceUrl   | javascript:alert(1)          |
      | sourceUrl   | ftp://example.com            |
      | sourceUrl   | no url                       |
      | sourceUrl   | https://example.com/x*110    |
      | category    | x*201                        |
      | tags        | ["x*101"]                    |

  @op-createSnippet
  Scenario Outline: Accept input at the limit
    When I create a snippet whose "<field>" is '<value>'
    Then the status is 201

    Examples:
      | field       | value     |
      | title       | x*500     |
      | description | x*20000   |
      | category    | x*200     |
      | tags        | ["x*100"] |

  @op-createSnippet
  Scenario Outline: Limit the number of tags
    When I create a snippet with <count> tags
    Then the status is <status>

    Examples:
      | count | status |
      | 100   | 201    |
      | 101   | 400    |

  @op-createSnippet
  Scenario: Normalize tags
    When I send "POST" "/snippets" with:
      """
      {"title":"Tags","tags":[" React ","react","TypeScript",""]}
      """
    Then the response field "data.tags" equals:
      """
      ["react","typescript"]
      """

  @op-createSnippet
  Scenario: Replay a create
    Given the next request has the header "Idempotency-Key" with "create-retry-1"
    When I send "POST" "/snippets" with:
      """
      {"title":"Once"}
      """
    Given the variable "first" is the response field "data.id"
    And the next request has the header "Idempotency-Key" with "create-retry-1"
    When I send "POST" "/snippets" with:
      """
      {"title":"Once"}
      """
    Then the status is 201
    And the response header "Idempotency-Replayed" is "true"
    And the response field "data.id" is "{first}"
    And the library is "Once"

  @op-createSnippet
  Scenario: Reuse an idempotency key
    Given the next request has the header "Idempotency-Key" with "create-retry-1"
    When I send "POST" "/snippets" with:
      """
      {"title":"Once"}
      """
    Given the next request has the header "Idempotency-Key" with "create-retry-1"
    When I send "POST" "/snippets" with:
      """
      {"title":"Different"}
      """
    Then the status is 409
    And the error code is "CONFLICT"
    And the library is "Once"

  @op-createSnippet
  Scenario Outline: Check the idempotency key
    Given the next request has the header "Idempotency-Key" with "<key>"
    When I send "POST" "/snippets" with:
      """
      {"title":"Key"}
      """
    Then the status is <status>

    Examples:
      | key       | status |
      | short     | 400    |
      | has space | 400    |
      | valid.k-1 | 201    |

  @op-getSnippet
  Scenario: Read a snippet
    Given a snippet "Alpha"
    When I send "GET" "/snippets/{id:Alpha}"
    Then the status is 200
    And the response field "data.title" is "Alpha"
    And the response header "ETag" is "{etag:Alpha}"

  @op-getSnippet @op-updateSnippet @op-deleteSnippet @op-duplicateSnippet @op-toggleArchive @op-toggleFavorite
  Scenario Outline: Use a missing snippet
    When I send "<method>" "/snippets/missing<action>" with:
      """
      {}
      """
    Then the status is 404
    And the error code is "NOT_FOUND"

    Examples:
      | method | action     |
      | GET    |            |
      | PATCH  |            |
      | DELETE |            |
      | POST   | /duplicate |
      | POST   | /archive   |
      | POST   | /favorite  |

  @op-updateSnippet
  Scenario: Update a snippet
    Given a snippet "Alpha" with:
      | html | <p>old</p> |
      | css  | p {}       |
    And the next request has the header "If-Match" with "{etag:Alpha}"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"html":"<p>new</p>"}
      """
    Then the status is 200
    And the response field "data.html" is "<p>new</p>"
    And the response field "data.css" is "p {}"
    And the response field "data.title" is "Alpha"

  @op-updateSnippet
  Scenario: An update changes the version tag
    Given a snippet "Alpha"
    And the next request has the header "If-Match" with "{etag:Alpha}"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"title":"Renamed"}
      """
    Then the response header "ETag" is not "{etag:Alpha}"

  @op-updateSnippet
  Scenario: Save twice in a row with tags outside the English alphabet
    Given a snippet "Alpha" with:
      | tags | ["zebra","übung"] |
    When I send "GET" "/snippets/{id:Alpha}"
    Then the response header "ETag" is "{etag:Alpha}"
    Given the next request has the header "If-Match" with "{etag:Alpha}"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"tags":["übung","zebra","äpfel"]}
      """
    Then the status is 200
    Given the next request has the header "If-Match" with "{etag:Alpha}"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"html":"<p>second</p>"}
      """
    Then the status is 200

  @op-updateSnippet
  Scenario: Reject an update after an import with unchanged dates
    Given a snippet "Alpha"
    And the next request has the header "If-Match" with "{etag:Alpha}"
    When a backup with unchanged dates replaces "html" of "Alpha" with "<p>corrected</p>"
    And I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"html":"<p>stale</p>"}
      """
    Then the status is 412
    And the stored snippet "Alpha" has "<p>corrected</p>" as "html"

  @op-updateSnippet
  Scenario: Reject a stale update
    Given a snippet "Alpha"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"description":"first"}
      """
    Given the next request has the header "If-Match" with "\"outdated\""
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"description":"stale"}
      """
    Then the status is 412
    And the error code is "PRECONDITION_FAILED"
    And the stored snippet "Alpha" has "first" as "description"

  @op-updateSnippet
  Scenario: Updates within one millisecond
    Given a snippet "Alpha"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"description":"one"}
      """
    Given the variable "first" is the response field "data.updatedAt"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"description":"two"}
      """
    Then the response field "data.updatedAt" is not "{first}"

  @op-updateSnippet
  Scenario: Update without a version tag
    Given a snippet "Alpha"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"favorite":true,"archived":true}
      """
    Then the status is 200
    And the stored snippet "Alpha" has "true" as "favorite"
    And the stored snippet "Alpha" has "true" as "archived"

  @op-updateSnippet
  Scenario: Reject an invalid update
    Given a snippet "Alpha"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"title":""}
      """
    Then the status is 400
    And the library is "Alpha"

  @op-deleteSnippet
  Scenario: Delete a snippet
    Given a snippet "Alpha"
    When I send "DELETE" "/snippets/{id:Alpha}"
    Then the status is 204
    When I send "GET" "/snippets/{id:Alpha}"
    Then the status is 404

  @op-duplicateSnippet
  Scenario: Duplicate a snippet
    Given a snippet "Alpha" with:
      | html     | <p>a</p> |
      | favorite | true     |
      | archived | true     |
    When I send "POST" "/snippets/{id:Alpha}/duplicate"
    Then the status is 201
    And the response field "data.title" is "Alpha (Copy)"
    And the response field "data.id" is not "{id:Alpha}"
    And the response field "data.html" is "<p>a</p>"
    And the response field "data.favorite" is "false"
    And the response field "data.archived" is "false"

  @op-duplicateSnippet
  Scenario Outline: Duplicate a copy
    Given a snippet "<title>"
    When I send "POST" "/snippets/{id:<title>}/duplicate"
    Then the response field "data.title" is "Alpha (Copy)"

    Examples:
      | title          |
      | Alpha (Copy)   |
      | Alpha (Copy 2) |

  @op-toggleArchive @op-toggleFavorite
  Scenario Outline: Toggle a state
    Given a snippet "Alpha"
    When I send "POST" "/snippets/{id:Alpha}/<action>"
    Then the status is 200
    And the response field "data.<state>" is "true"
    When I send "POST" "/snippets/{id:Alpha}/<action>"
    Then the response field "data.<state>" is "false"

    Examples:
      | action   | state    |
      | archive  | archived |
      | favorite | favorite |

  @op-listSnippets
  Scenario: List a page
    Given a snippet "Alpha"
    And a snippet "Beta"
    And a snippet "Gamma"
    When I send "GET" "/snippets?page=2&pageSize=1&sort=title&direction=asc"
    Then the response lists "Beta"
    And the response field "total" is "3"
    And the response field "page" is "2"
    And the response field "pageSize" is "1"

  @op-listSnippets
  Scenario: List defaults
    Given 51 snippets exist
    And a snippet "Stored" with:
      | archived | true |
    When I send "GET" "/snippets"
    Then the response contains 50 entries
    And the response field "data.0.title" is "Stored"
    And the response field "data.1.title" is "Snippet 51"
    And the response field "total" is "52"

  @op-listSnippets
  Scenario Outline: Sort a list
    Given a snippet "Beta"
    And a snippet "Alpha"
    And a snippet "Beta" with:
      | description | second |
    And a snippet "Gamma"
    When I send "PATCH" "/snippets/{id:Alpha}" with:
      """
      {"description":"latest"}
      """
    And I send "GET" "/snippets?sort=<sort>&direction=<direction>&pageSize=1"
    Then the response lists "<first>"

    Examples:
      | sort      | direction | first |
      | title     | asc       | Alpha |
      | title     | desc      | Gamma |
      | createdAt | asc       | Beta  |
      | createdAt | desc      | Gamma |
      | updatedAt | asc       | Beta  |
      | updatedAt | desc      | Alpha |

  @op-listSnippets
  Scenario Outline: Filter a list
    Given a snippet "Alpha" with:
      | category | UI      |
      | tags     | ["one"] |
      | favorite | true    |
    And a snippet "Beta" with:
      | category | API     |
      | tags     | ["two"] |
      | archived | true    |
    And a snippet "Gamma"
    When I send "GET" "/snippets?<query>&sort=title&direction=asc"
    Then the response lists "<titles>"

    Examples:
      | query           | titles       |
      | archived=true   | Beta         |
      | archived=false  | Alpha, Gamma |
      | favorite=true   | Alpha        |
      | favorite=false  | Beta, Gamma  |
      | category=API    | Beta         |
      | tag=one         | Alpha        |
      | tag=ONE         | Alpha        |
      | tag=one&tag=two | Alpha, Beta  |

  @op-listSnippets
  Scenario Outline: Reject unusable pages
    When I send "GET" "/snippets?<query>"
    Then the status is 400

    Examples:
      | query                 |
      | page=0                |
      | page=1000001          |
      | page=9007199254740991 |
      | pageSize=0            |
      | pageSize=101          |
      | sort=color            |
      | direction=up          |

  @op-listSnippets
  Scenario: Tags belong to their snippet
    Given a snippet "Alpha" with:
      | tags | ["one","two"] |
    And a snippet "Beta" with:
      | tags | ["two"] |
    And a snippet "Gamma"
    When I send "GET" "/snippets?sort=title&direction=asc"
    Then the response field "data.0.tags" equals:
      """
      ["one","two"]
      """
    And the response field "data.1.tags" equals:
      """
      ["two"]
      """
    And the response field "data.2.tags" equals:
      """
      []
      """
