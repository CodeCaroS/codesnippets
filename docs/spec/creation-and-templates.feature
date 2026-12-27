Feature: Creating snippets and using templates

  Scenario: Create from a template
    Given the snippet "Alpha" is open
    When I choose "Templates"
    And I choose the menu entry "Vue 3 + CDN"
    Then a dialog "Create Snippet" is open
    And the field "Title" contains "Vue 3 + CDN"
    When I choose "Create Workspace Snippet"
    Then the snippet "Vue 3 + CDN" is shown
    And no dialog is open
    And the library is "Alpha, Vue 3 + CDN"

  Scenario: Create a blank snippet
    When I open "/"
    And I choose "New Snippet"
    Then the field "Title" contains "New Custom Snippet"
    When I choose "Create Workspace Snippet"
    Then the snippet "New Custom Snippet" is shown

  Scenario: Create a snippet with my own details
    When I open "/"
    And I choose "New Snippet"
    And I enter "Mine" into "Title"
    And I enter "Tools" into "Category"
    And I enter "b, a" into "Tags"
    And I enter "Explains" into "Description"
    And I choose "Create Workspace Snippet"
    Then the snippet "Mine" is shown
    And the stored snippet "Mine" has "Tools" as "category"
    And the stored snippet "Mine" has "a,b" as "tags"
    And the stored snippet "Mine" has "Explains" as "description"

  Scenario: Save the first snippet directly
    When I open "/"
    And I replace the code with "first"
    And I choose "Save"
    Then the snippet "Untitled snippet" is shown
    And the stored snippet "Untitled snippet" has "first" as "html"

  Scenario: Text typed while the first snippet is saved
    When I open "/"
    And the answer to the next "POST" request to "/snippets" is held back
    And I replace the code with "first"
    And I press "Control+s"
    And I type " second" into the code
    And the held answer arrives
    And I type " third" into the code
    Then the code is "first second third"
    And I see "UNSAVED"
    When I choose "Save"
    Then the stored snippet "Untitled snippet" has "first second third" as "html"

  Scenario: Switch the template in the dialog
    When I open "/"
    And I choose "New Snippet"
    And I choose "Tailwind Grid / Bento"
    Then the field "Title" contains "Tailwind Grid / Bento"
    And the field "Category" contains "Layouts"
    When I choose "Blank"
    Then the field "Title" contains "New Custom Snippet"
    And the field "Category" contains "Examples"

  Scenario: Create without a title
    When I open "/"
    And I choose "New Snippet"
    And I enter " " into "Title"
    And I choose "Create Workspace Snippet"
    Then the snippet "Untitled snippet" is shown

  Scenario: Create without a category
    When I open "/"
    And I choose "New Snippet"
    And I enter "Sorted" into "Title"
    And I enter "" into "Category"
    And I choose "Create Workspace Snippet"
    Then the stored snippet "Sorted" has "Examples" as "category"

  Scenario: Open the create dialog by address
    When I open "/snippets/new"
    Then a dialog "Create Snippet" is open
    And the address is "/"

  Scenario: Save the current code as a template
    Given the snippet "Alpha" is open
    When I choose "Templates"
    And I choose the menu entry "Save Current as Template"
    Then a dialog "Create Template" is open
    When I enter "My template" into "Template Name"
    And I choose "Save Template"
    And I reload the page
    And I choose "Templates"
    And I choose the menu entry "My template"
    And I choose "Create Workspace Snippet"
    Then the snippet "My template" is shown
    And the stored snippet "My template" has "<p>one</p>" as "html"

  Scenario: Templates of two tabs
    Given the snippet "Alpha" is open
    And the snippet is open in a second tab
    When I save the current code as the template "One"
    And I save the current code as the template "Two" in the second tab
    And I choose "Templates"
    Then the menu entry "One" is available
    And the menu entry "Two" is available
    When I reload the page
    And I choose "Templates"
    Then the menu entry "One" is available
    And the menu entry "Two" is available

  Scenario: Delete a custom template
    Given the snippet "Alpha" is open
    When I choose "Templates"
    And I choose the menu entry "Save Current as Template"
    And I enter "My template" into "Template Name"
    And I choose "Save Template"
    And I choose "Templates"
    And I accept the next question
    And I choose the menu entry "Delete template My template"
    Then the question was 'Delete template "My template"?'
    When I choose "Templates"
    Then the menu entry "My template" is not available

  Scenario: Built-in templates cannot be deleted
    When I open "/"
    And I choose "Templates"
    Then the menu entry "Delete template Vue 3 + CDN" is not available

  Scenario: Invalid stored templates
    Given this browser stores '[{"id":"bad"},{"id":"good","name":"Good","title":"Good","category":"","description":"","tags":[],"html":"","css":"","javascript":""}]' as "codesnippets:custom-templates"
    When I open "/"
    And I choose "Templates"
    Then the menu entry "Good" is available
    And the menu entry "Delete template Good" is available

  Scenario Outline: Built-in templates
    When I open "/"
    And I choose "Templates"
    And I choose the menu entry "<template>"
    And I choose "Create Workspace Snippet"
    Then the snippet "<template>" is shown
    And every script of "<template>" has an exact version and an integrity hash

    Examples:
      | template              |
      | React 18 + CDN        |
      | Tailwind Grid / Bento |
      | Vue 3 + CDN           |

  Scenario: Menu position
    Given the window is 360 by 740
    When I open "/"
    And I choose "Templates"
    Then the menu is inside the window

  Scenario: Use the menu with the keyboard
    When I open "/"
    And I choose "Templates"
    Then the menu entry "Save Current as Template" is focused
    When I press "ArrowDown"
    Then the menu entry "React 18 + CDN" is focused
    When I press "ArrowUp"
    And I press "ArrowUp"
    Then the menu entry "Vue 3 + CDN" is focused
    When I press "Escape"
    Then the menu is closed
    And the button "Templates" is focused

  Scenario: Close the menu with the pointer
    When I open "/"
    And I choose "Templates"
    And I press outside the menu
    Then the menu is closed

  Scenario Outline: Close a dialog
    When I open "/"
    And I focus "New Snippet"
    And I press "Enter"
    Then a dialog "Create Snippet" is open
    When I press "<key>"
    Then no dialog is open
    And the button "New Snippet" is focused

    Examples:
      | key    |
      | Escape |

  Scenario: Close a dialog with its button
    When I open "/"
    And I focus "New Snippet"
    And I press "Enter"
    And I choose "Close"
    Then no dialog is open
    And the button "New Snippet" is focused
