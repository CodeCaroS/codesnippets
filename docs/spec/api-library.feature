Feature: Search, collections, backup and preview API
  All paths are relative to "/api/v1".

  Background:
    Given the API is running

  @op-searchSnippets
  Scenario Outline: Search text in every field
    Given a snippet "Other"
    And a snippet "<title>" with:
      | <field> | <value> |
    When I send "POST" "/search" with:
      """
      {"text":"NEEDLE"}
      """
    Then the response lists "<title>"

    Examples:
      | title     | field       | value                  |
      | My needle | description | text                   |
      | Target    | description | a needle               |
      | Target    | sourceUrl   | https://needle.example |
      | Target    | html        | <p>needle</p>          |
      | Target    | css         | .needle {}             |
      | Target    | javascript  | const needle = 1;      |

  @op-searchSnippets
  Scenario Outline: Search ignores case in every alphabet
    Given a snippet "Übung" with:
      | description | ΣΟΦΙΑ und Ärger |
    And a snippet "Other"
    When I send "POST" "/search" with:
      """
      {"text":"<text>"}
      """
    Then the response lists "Übung"

    Examples:
      | text  |
      | übung |
      | ÜBUNG |
      | ärger |
      | σοφια |

  @op-searchSnippets
  Scenario: Search with pages
    Given a snippet "Alpha"
    And a snippet "Beta"
    And a snippet "Gamma"
    When I send "POST" "/search" with:
      """
      {"text":"a","page":2,"pageSize":1,"sort":"title","direction":"asc"}
      """
    Then the response lists "Beta"
    And the response field "total" is "3"

  @op-searchSnippets
  Scenario Outline: Search is literal
    Given a snippet "<title>"
    And a snippet "Other"
    When I send "POST" "/search" with:
      """
      {"text":"<text>"}
      """
    Then the response lists "<title>"

    Examples:
      | title      | text |
      | 100% width | %    |
      | snake_case | _    |

  @op-searchSnippets
  Scenario Outline: Combine search and filters
    Given a snippet "Alpha" with:
      | category | UI      |
      | tags     | ["one"] |
      | favorite | true    |
    And a snippet "Alpine" with:
      | category | API     |
      | archived | true    |
    When I send "POST" "/search" with:
      """
      {"text":"alp",<filter>}
      """
    Then the response lists "<title>"

    Examples:
      | filter           | title  |
      | "archived":true  | Alpine |
      | "favorite":true  | Alpha  |
      | "category":"API" | Alpine |
      | "tags":["one"]   | Alpha  |

  @op-searchSnippets
  Scenario Outline: Reject unusable searches
    When I send "POST" "/search" with:
      """
      <body>
      """
    Then the status is 400

    Examples:
      | body             |
      | {"page":0}       |
      | {"page":1000001} |
      | {"pageSize":101} |
      | {"sort":"color"} |
      | []               |

  @op-searchSnippets
  Scenario Outline: Limit the search text
    When I search for <count> characters
    Then the status is <status>

    Examples:
      | count | status |
      | 500   | 200    |
      | 501   | 400    |

  @op-listTags
  Scenario: List tags
    Given a snippet "Alpha" with:
      | tags | ["two","one"] |
    When I send "GET" "/tags"
    Then the response lists "one, two"
    And the response field "total" is "2"

  @op-listTags
  Scenario: Unused tags disappear
    Given a snippet "Alpha" with:
      | tags | ["one"] |
    And a snippet "Beta" with:
      | tags | ["two"] |
    When I send "DELETE" "/snippets/{id:Alpha}"
    And I send "PATCH" "/snippets/{id:Beta}" with:
      """
      {"tags":["three"]}
      """
    And I send "GET" "/tags"
    Then the response lists "three"

  @op-listCategories
  Scenario: List categories
    Given a snippet "Alpha" with:
      | category | UI |
    And a snippet "Beta" with:
      | category | API |
    And a snippet "Gamma" with:
      | category | UI |
    And a snippet "Delta"
    When I send "GET" "/categories"
    Then the response lists "API, UI"

  @op-exportLibrary
  Scenario: Export the library
    Given a snippet "Alpha" with:
      | sourceUrl | https://example.com |
      | archived  | true                |
    When I send "GET" "/export"
    Then the status is 200
    And the response field "version" is "0.1.0"
    And the response field "exportedAt" is not ""
    And the response field "snippets.length" is "1"
    And the response field "snippets.0.sourceUrl" is "https://example.com"
    And the response field "snippets.0.archived" is "true"

  @op-importLibrary
  Scenario: Import a backup
    When I import a backup with the snippets "a, b" of 1 bytes each
    Then the status is 201
    And the response field "imported" is "2"
    And the library is "a, b"

  @op-importLibrary
  Scenario: Import a large backup
    When I import a backup with the snippets "a, b" of 900000 bytes each
    Then the status is 201

  @op-importLibrary
  Scenario: Reject a backup that is too large
    When I import a backup with the snippets "a, b" of 27000000 bytes each
    Then the status is 413
    And the library is ""

  @op-importLibrary
  Scenario: Import is atomic
    When storing the snippet "b" fails during an import of "a, b, c"
    Then the status is 500
    And the library is ""

  @op-importLibrary
  Scenario Outline: Reject an unusable backup
    When I import a backup in which snippet "second" has "<value>" as "<field>"
    Then the status is 400
    And the library is ""

    Examples:
      | field     | value               |
      | sourceUrl | javascript:alert(1) |
      | createdAt | yesterday           |
      | title     |                     |
      | favorite  | yes                 |

  @op-importLibrary
  Scenario: Restore an export
    Given a snippet "Alpha" with:
      | tags     | ["one"] |
      | favorite | true    |
    When I send "GET" "/export"
    Given the variable "id" is the response field "snippets.0.id"
    When I import the exported library again
    Then the status is 201
    And the library is "Alpha"
    When I send "GET" "/snippets/{id}"
    Then the response field "data.favorite" is "true"
    And the response field "data.tags" equals:
      """
      ["one"]
      """

  @op-buildPreview
  Scenario: Build a preview document
    When I send "POST" "/run" with:
      """
      {"executionId":"6dce4941-5a76-45a8-a05d-0a0c7c9459c7","html":"<div>Hello</div>","css":"b{}","javascript":"console.log(1)"}
      """
    Then the status is 200
    And the response text contains "<div>Hello</div>"
    And the response text contains "<style>b{}</style>"
    And the response text contains "codesnippets-preview"
    And the response text contains "6dce4941-5a76-45a8-a05d-0a0c7c9459c7"

  @op-buildPreview
  Scenario: Invalid execution ID
    When I send "POST" "/run" with:
      """
      {"executionId":"1","html":""}
      """
    Then the status is 400
