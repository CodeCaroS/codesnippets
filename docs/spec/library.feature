Feature: Snippet library
  A person finds, opens and organizes snippets in the workspace.

  Scenario: The newest snippet opens first
    Given the library contains "Old, New"
    When I open "/"
    Then the snippet "New" is shown
    And the address is "/snippets/{id:New}"
    And the code is "<p>New</p>"

  Scenario: An empty library
    When I open "/"
    Then I see "No snippets here yet."
    And the code is '<div class="app">Hello CodeSnippets</div>'
    And the address is "/"

  Scenario: Every snippet is listed
    Given 120 snippets exist
    When I open "/"
    Then the library lists 120 entries

  Scenario: The list cannot be loaded
    Given the library contains "Alpha"
    And the server rejects "GET" requests to "/snippets" with "Broken"
    When I open "/"
    Then I see the alert "Broken"
    Given the server works again
    When I choose "Retry"
    Then the library lists "Alpha"

  Scenario Outline: Choose a library view
    Given a snippet "Plain"
    And a snippet "Loved" with:
      | favorite | true |
    And a snippet "Stored" with:
      | archived | true |
    When I open "/"
    And I choose "<view>"
    Then the library lists "<snippets>"
    And the button "<view>" is pressed

    Examples:
      | view     | snippets     |
      | All      | Loved, Plain |
      | Starred  | Loved        |
      | Archived | Stored       |

  Scenario Outline: Search in all text
    Given a snippet "Other"
    And a snippet "<title>" with:
      | <field> | <value> |
    When I open "/"
    And I enter "NEEDLE" into "Search snippets"
    Then the library lists "<title>"

    Examples:
      | title      | field       | value                  |
      | My needle  | description | text                   |
      | Target     | description | a needle               |
      | Target     | sourceUrl   | https://needle.example |
      | Target     | html        | <p>needle</p>          |
      | Target     | css         | .needle {}             |
      | Target     | javascript  | const needle = 1;      |
      | Target     | tags        | ["needle"]             |

  Scenario: Filter by several categories and tags
    Given these snippets:
      | title | category | tags |
      | Alpha | UI       | one  |
      | Beta  | API      | two  |
      | Gamma | UI       | none |
      | Delta | Other    | one  |
    When I open "/"
    And I enter "UI, API" into "Categories"
    Then the library lists "Alpha, Beta, Gamma"
    When I enter "#one, #two" into "Filter by Tag"
    Then the library lists "Alpha, Beta"

  Scenario: Clear a filter
    Given these snippets:
      | title | category | tags |
      | Alpha | UI       | one  |
      | Beta  | API      | two  |
    When I open "/"
    And I enter "#one" into "Filter by Tag"
    Then the library lists "Alpha"
    When I choose "Clear selection"
    Then the library lists "Alpha, Beta"
    And the field "Filter by Tag" contains ""

  Scenario: Type separators in list fields
    Given these snippets:
      | title | category | tags |
      | Alpha | UI       | one  |
    When I open "/"
    And I type "#one, " into "Filter by Tag"
    Then the field "Filter by Tag" contains "#one, "

  Scenario: No match
    Given the library contains "Alpha"
    When I open "/"
    And I enter "nothing" into "Search snippets"
    Then I see "No snippets match your filters."

  Scenario: Open another snippet
    Given the library contains "Alpha, Beta"
    When I open "/"
    And I select the snippet "Alpha"
    Then the snippet "Alpha" is shown
    And the code is "<p>Alpha</p>"
    And the preview shows "Alpha"
    When I choose "metadata.json"
    Then the field "Snippet Title" contains "Alpha"

  Scenario: Toggle favorite
    Given the snippet "Alpha" is open
    When I choose "Favorite Alpha"
    Then the button "Favorite Alpha" is pressed
    And the stored snippet "Alpha" has "true" as "favorite"
    When I choose "Favorite Alpha"
    Then the button "Favorite Alpha" is released
    And the stored snippet "Alpha" has "false" as "favorite"

  Scenario: Toggle archive
    Given the snippet "Alpha" is open
    When I choose "Archive Alpha"
    Then the stored snippet "Alpha" has "true" as "archived"
    And the library lists ""
    When I choose "Archived"
    Then the button "Archive Alpha" is pressed
    When I choose "Archive Alpha"
    Then the stored snippet "Alpha" has "false" as "archived"

  Scenario: Duplicate a snippet
    Given the snippet "Alpha" is open
    When I choose "Duplicate Alpha"
    Then the snippet "Alpha (Copy)" is shown
    And the library is "Alpha, Alpha (Copy)"

  Scenario: Delete a snippet
    Given the library contains "Alpha, Beta"
    And the snippet "Beta" is open
    When I replace the code with "draft"
    Then I see "UNSAVED"
    When I accept the next question
    And I choose "Delete Beta"
    Then the question was 'Delete "Beta"?'
    And the snippet "Alpha" is shown
    And the library is "Alpha"
    And this browser stores no draft

  Scenario: Cancel a deletion
    Given the snippet "Alpha" is open
    When I reject the next question
    And I choose "Delete Alpha"
    Then the question was 'Delete "Alpha"?'
    And the library is "Alpha"

  Scenario Outline: An action fails
    Given the snippet "Alpha" is open
    And the server rejects "<method>" requests to "/snippets" with "Broken"
    When I accept the next question
    And I choose "<action> Alpha"
    Then I see the alert "Broken"
    When I choose "Dismiss"
    Then no alert is shown

    Examples:
      | action    | method |
      | Favorite  | POST   |
      | Archive   | POST   |
      | Duplicate | POST   |
      | Delete    | DELETE |

  Scenario: Creating a snippet fails
    Given the snippet "Alpha" is open
    And the server rejects "POST" requests to "/snippets" with "Broken"
    When I choose "New Snippet"
    And I choose "Create Workspace Snippet"
    Then I see the alert "Broken"
    And the library is "Alpha"

  Scenario: Collapse the library
    Given the snippet "Alpha" is open
    When I choose "Collapse Library Explorer"
    Then the button "Expand Library Explorer" is visible
    And I do not see "New Snippet"
    When I choose "Expand Library Explorer"
    Then I see "New Snippet"
