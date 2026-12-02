Feature: Snippet library
  A person finds, opens and organizes snippets in the workspace.

  Background:
    Given the workspace is open

  @automated
  Scenario: The newest snippet opens first
    Given the library contains snippets
    When I open "/"
    Then the most recently updated snippet is opened
    And the address changes to "/snippets/:id"

  @manual
  Scenario: An empty library
    Given the library is empty
    Then the list says "No snippets here yet."
    And the editor contains an unsaved default snippet

  @automated
  Scenario: Every snippet is listed
    Given the library contains more than 100 snippets
    When the list loads
    Then all pages are loaded

  @manual
  Scenario: The list cannot be loaded
    Given the server is unavailable
    Then the list shows the error and a "Retry" button

  @manual
  Scenario Outline: Choose a library view
    When I choose "<view>"
    Then only <snippets> are listed
    And the chosen view is announced as pressed

    Examples:
      | view     | snippets                           |
      | All      | snippets that are not archived     |
      | Starred  | favorites that are not archived    |
      | Archived | archived snippets                  |

  @manual
  Scenario Outline: Search in all text
    Given one snippet contains "needle" in its <field>
    When I search for "NEEDLE"
    Then only that snippet is listed

    Examples:
      | field       |
      | title       |
      | description |
      | source URL  |
      | HTML        |
      | CSS         |
      | JavaScript  |
      | tags        |

  @manual
  Scenario: Filter by several categories and tags
    When I enter two categories and two tags separated by commas
    Then snippets matching any category and any tag are listed
    And "Clear selection" removes a filter

  @automated
  Scenario: Type separators in list fields
    When I type "#ui, " into a comma-separated field
    Then the text stays as typed

  @manual
  Scenario: No match
    Given the library is not empty
    When no snippet matches the filters
    Then the list says "No snippets match your filters."

  @automated
  Scenario: Open another snippet
    When I select a snippet in the list
    Then its code, metadata and preview are shown
    And the entry is marked as current

  @manual
  Scenario: Toggle favorite and archive
    When I use "Favorite" or "Archive" on an entry
    Then its state is toggled on the server
    And the button state is announced as pressed or not pressed

  @manual
  Scenario: Duplicate a snippet
    When I use "Duplicate" on an entry
    Then the copy is opened

  @manual
  Scenario: Delete a snippet
    When I use "Delete" on an entry
    Then I am asked for confirmation
    When I confirm
    Then the snippet and its local draft are removed
    And another snippet is opened if the deleted one was open

  @manual
  Scenario: Cancel a deletion
    When I use "Delete" on an entry and cancel
    Then the snippet remains

  @manual
  Scenario: An action fails
    When a favorite, archive, duplicate, create or delete request fails
    Then the error is shown as a dismissible alert

  @manual
  Scenario: Collapse the library
    When I collapse the library explorer
    Then only its expand button remains visible
