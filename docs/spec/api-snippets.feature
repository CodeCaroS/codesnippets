Feature: Snippet API
  All paths are relative to "/api/v1".

  @automated @op-createSnippet
  Scenario: Create a snippet
    When I POST a title to "/snippets"
    Then the status is 201
    And the response contains the snippet and an ETag

  @automated @op-createSnippet
  Scenario Outline: Reject invalid input
    When I POST a snippet with <input>
    Then the status is 400 and the code is "VALIDATION_ERROR"

    Examples:
      | input                           |
      | an empty title                  |
      | a "javascript:" source URL      |

  @manual @op-createSnippet
  Scenario Outline: Enforce limits
    When I POST a snippet with <input>
    Then the status is 400 and the code is "VALIDATION_ERROR"

    Examples:
      | input                                    |
      | a title longer than 500 characters       |
      | a description longer than 20000 characters |
      | a source URL longer than 2048 characters |
      | a category longer than 200 characters    |
      | more than 100 tags                       |
      | a tag longer than 100 characters         |

  @automated @op-createSnippet
  Scenario: Normalize tags
    When I save the tags " React ", "react" and "TypeScript"
    Then the tags are "react" and "typescript"

  @automated @op-createSnippet
  Scenario: Replay a create
    Given I created a snippet with an Idempotency-Key
    When I repeat the same request within 24 hours
    Then the same snippet is returned with "Idempotency-Replayed: true"

  @automated @op-createSnippet
  Scenario: Reuse an idempotency key
    Given I created a snippet with an Idempotency-Key
    When I send a different request with that key
    Then the status is 409 and the code is "CONFLICT"

  @manual @op-createSnippet
  Scenario: Invalid idempotency key
    When the key is not 8 to 128 characters of letters, digits, ".", "_", ":" or "-"
    Then the status is 400

  @automated @op-createSnippet
  Scenario: Bounded idempotency storage
    Then at most 1000 keys are kept
    And each key expires after 24 hours

  @automated @op-getSnippet
  Scenario: Read a snippet
    When I GET "/snippets/:id"
    Then the status is 200 and an ETag is returned

  @automated @op-getSnippet
  Scenario: Read a missing snippet
    When I GET "/snippets/missing"
    Then the status is 404 and the code is "NOT_FOUND"

  @manual @op-updateSnippet @op-deleteSnippet @op-duplicateSnippet @op-toggleArchive @op-toggleFavorite
  Scenario Outline: Change a missing snippet
    When I <action> a missing snippet
    Then the status is 404

    Examples:
      | action          |
      | update          |
      | delete          |
      | duplicate       |
      | archive         |
      | favorite        |

  @automated @op-updateSnippet
  Scenario: Update a snippet
    When I PATCH some fields with the current ETag
    Then only those fields change
    And the ETag changes

  @automated @op-updateSnippet
  Scenario: Reject a stale update
    When I PATCH with an outdated ETag
    Then the status is 412 and the code is "PRECONDITION_FAILED"
    And the snippet is unchanged

  @automated @op-updateSnippet
  Scenario: Updates within one millisecond
    When a snippet is updated twice at once
    Then both versions have different timestamps

  @manual @op-updateSnippet
  Scenario: Update without a version tag
    When I PATCH without If-Match
    Then the latest version is updated

  @automated @op-deleteSnippet
  Scenario: Delete a snippet
    When I DELETE "/snippets/:id"
    Then the status is 204
    And reading it returns 404

  @automated @op-duplicateSnippet
  Scenario: Duplicate a snippet
    When I POST "/snippets/:id/duplicate"
    Then the status is 201 with a new ID
    And the title ends with exactly one "(Copy)"
    And the copy is neither favorite nor archived

  @automated @op-toggleArchive @op-toggleFavorite
  Scenario Outline: Toggle a state
    When I POST "/snippets/:id/<action>"
    Then the state "<state>" is inverted

    Examples:
      | action   | state    |
      | archive  | archived |
      | favorite | favorite |

  @automated @op-listSnippets
  Scenario: List a page
    Given three snippets exist
    When I GET "/snippets?page=2&pageSize=1&sort=title&direction=asc"
    Then one snippet, the total 3, the page and the page size are returned

  @manual @op-listSnippets
  Scenario: List defaults
    When I GET "/snippets"
    Then up to 50 snippets are returned, newest update first
    And archived snippets are included

  @manual @op-listSnippets
  Scenario Outline: Filter a list
    When I filter by <filter>
    Then only matching snippets are returned

    Examples:
      | filter         |
      | archived       |
      | favorite       |
      | category       |
      | one tag        |
      | several tags   |

  @automated @op-listSnippets
  Scenario: Reject extreme pages
    When the page is greater than 1000000
    Then the status is 400

  @manual @op-listSnippets
  Scenario: Reject large pages
    When the page size is greater than 100
    Then the status is 400

  @automated @op-listSnippets
  Scenario: Tags belong to their snippet
    When several snippets with different tags are listed
    Then each has exactly its own tags
