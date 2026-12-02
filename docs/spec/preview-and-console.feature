Feature: Preview and console

  @automated
  Scenario: Run when a snippet opens
    When a snippet is opened
    Then its preview runs

  @manual
  Scenario: Run automatically
    Given "Auto-run" is on
    When I change code and pause
    Then the preview runs with the new code

  @automated
  Scenario: Do not run automatically
    Given "Auto-run" is off
    When I change code
    Then the preview does not run

  @manual
  Scenario Outline: Run on request
    When I use <trigger>
    Then the console is cleared and the preview runs

    Examples:
      | trigger         |
      | "Run"           |
      | "Reset Preview" |
      | Ctrl+Enter      |
      | Cmd+Enter       |

  @automated
  Scenario: Outdated results
    Given a newer run has started
    When the result or a console message of an older run arrives
    Then it is ignored

  @manual
  Scenario: Building the preview fails
    When the preview cannot be built
    Then "Preview Generation Failed" and the reason are shown

  @manual
  Scenario Outline: Choose a viewport
    When I choose "<viewport>"
    Then the preview is <size> wide where space allows

    Examples:
      | viewport | size    |
      | Mobile   | 390 px  |
      | Tablet   | 768 px  |
      | Desktop  | 1440 px |

  @manual
  Scenario: Landscape
    Given "Mobile" or "Tablet" is chosen
    When I choose "Landscape"
    Then width and height are exchanged
    And landscape is unavailable for "Desktop"

  @manual
  Scenario: Full screen
    When I open the preview in full screen
    Then I can leave it again with its button

  @automated
  Scenario: Transform JSX
    Given the snippet loads Babel
    When its JavaScript contains JSX
    Then it is transformed before it runs

  @automated
  Scenario Outline: Capture console output
    When the snippet produces <output>
    Then the console shows it with level "<level>"

    Examples:
      | output                        | level |
      | console.log                   | log   |
      | console.info                  | info  |
      | console.warn                  | warn  |
      | console.error                 | error |
      | an unhandled promise rejection | error |

  @manual
  Scenario: Capture uncaught errors
    When the snippet throws an error
    Then the console shows it with level "error"

  @manual
  Scenario: Show values
    When the snippet logs an object or undefined
    Then objects are shown as JSON and undefined as "undefined"

  @automated
  Scenario: Filter and collapse the console
    When I choose "warn"
    Then only warnings are shown
    When I toggle the console
    Then its output is hidden

  @manual
  Scenario: Clear the console
    When I clear the console
    Then it is empty

  @automated
  Scenario: Limit console memory
    When a snippet logs endlessly
    Then only the newest 500 entries are kept
    And each entry is limited to 10000 characters

  @manual
  Scenario: Resize editor and preview
    When I drag the separator, also across the preview
    Then the editor takes between 30 and 70 percent
    And the arrow keys resize in steps of 2 percent
