Feature: Search, collections, backup and preview API
  All paths are relative to "/api/v1".

  @automated @op-searchSnippets
  Scenario: Search text with pages
    When I POST a text, a page and a page size to "/search"
    Then that page of matches and the total are returned

  @automated @op-searchSnippets
  Scenario: Search is literal
    When I search for "%"
    Then only snippets containing "%" are returned

  @automated @op-searchSnippets
  Scenario: Combine search and filters
    When I search for a text in archived snippets
    Then only matches of both are returned

  @manual @op-searchSnippets
  Scenario: Reject long search text
    When the text is longer than 500 characters
    Then the status is 400

  @automated @op-listTags
  Scenario: List tags
    When I GET "/tags"
    Then every used tag is returned by name

  @manual @op-listTags
  Scenario: Unused tags disappear
    When the last snippet with a tag is deleted or changed
    Then the tag is no longer listed

  @automated @op-listCategories
  Scenario: List categories
    When I GET "/categories"
    Then every category that is not empty is returned once

  @automated @op-exportLibrary
  Scenario: Export the library
    When I GET "/export"
    Then all snippets, the export time and the version are returned

  @automated @op-importLibrary
  Scenario: Import a backup
    When I POST a backup to "/import"
    Then the status is 201 and the number of imported snippets is returned

  @automated @op-importLibrary
  Scenario: Import a large backup
    When I POST a backup between 1 MB and 50 MB
    Then it is imported

  @automated @op-importLibrary
  Scenario: Import is atomic
    When one snippet of a backup cannot be stored
    Then no snippet of that backup is stored

  @automated @op-importLibrary
  Scenario: Reject an unsafe backup
    When a backup contains a "javascript:" source URL
    Then the status is 400

  @manual @op-importLibrary
  Scenario: Replace by ID
    Given a snippet with the same ID exists
    When the backup is imported
    Then the snippet is replaced

  @automated @op-buildPreview
  Scenario: Build a preview document
    When I POST an execution ID and code to "/run"
    Then a document with the console bridge and that execution ID is returned

  @manual @op-buildPreview
  Scenario: Invalid execution ID
    When the execution ID is not a UUID
    Then the status is 400
