Feature: Preview and console

  Scenario: Run when a snippet opens
    Given the snippet "Alpha" is open
    Then the preview shows "one"
    And the server received 1 "POST" request to "/run"

  Scenario: Run automatically
    Given the snippet "Alpha" is open
    When I replace the code with "<p>two</p>"
    Then the preview shows "two"

  Scenario: Do not run automatically
    Given the snippet "Alpha" is open
    When I switch "Auto-run" off
    And I replace the code with "<p>two</p>"
    Then the preview does not show "two"
    And the server received 1 "POST" request to "/run"

  Scenario Outline: Run on request
    Given the snippet "Alpha" is open
    When I switch "Auto-run" off
    And I replace the code with "<p>two</p>"
    And I choose "<button>"
    Then the preview shows "two"
    And the console shows "<message>" as "info"

    Examples:
      | button        | message                            |
      | Run           | Executing sandbox compile cycle... |
      | Reset Preview | Resetting sandbox frame...         |

  Scenario Outline: Run with the keyboard
    Given the snippet "Alpha" is open
    When I switch "Auto-run" off
    And I replace the code with "<p>two</p>"
    And I press "<keys>"
    Then the preview shows "two"

    Examples:
      | keys          |
      | Control+Enter |
      | Meta+Enter    |

  Scenario: Outdated results
    Given the snippet "Alpha" is open
    And the answer to the next "POST" request to "/run" is held back
    When I replace the code with "<p>older</p>"
    And I choose "Run"
    And I replace the code with "<p>newer</p>"
    And I choose "Run"
    Then the preview shows "newer"
    When the held answer arrives
    Then the preview shows "newer"
    And the preview does not show "older"

  Scenario: Messages of another run
    Given a snippet "Forged" with:
      | javascript | parent.postMessage({source:'codesnippets-preview',type:'console',executionId:'old',level:'log',args:['forged']},'*');console.log('real') |
    When the snippet "Forged" is open
    Then the console shows "real" as "log"
    And the console does not show "forged"

  Scenario: Building the preview fails
    Given the server rejects "POST" requests to "/run" with "No preview today"
    When the snippet "Alpha" is open
    Then I see the alert "Preview Generation Failed"
    And I see the alert "No preview today"

  Scenario Outline: Choose a viewport
    Given the snippet "Alpha" is open
    When I choose "<viewport> viewport"
    Then the preview is sized "<width>" by "<height>"
    And the button "<viewport> viewport" is pressed

    Examples:
      | viewport       | width  | height |
      | Mobile 390px   | 390px  | 844px  |
      | Tablet 768px   | 768px  | 1024px |
      | Desktop 1440px | 1440px | 900px  |

  Scenario: Landscape
    Given the snippet "Alpha" is open
    Then the button "Use landscape orientation" is disabled
    When I choose "Mobile 390px viewport"
    And I choose "Use landscape orientation"
    Then the preview is sized "844px" by "390px"
    When I choose "Use portrait orientation"
    Then the preview is sized "390px" by "844px"

  Scenario: Full screen
    Given the snippet "Alpha" is open
    When I choose "Open fullscreen preview"
    Then the preview is in full screen
    When I choose "Exit fullscreen preview"
    Then the preview is not in full screen

  Scenario: Transform JSX
    Given the script "https://unpkg.com/babel.js" is served as:
      """
      window.Babel = { transform: (source) => ({ code: source.replace('<App />', '"jsx"') }) };
      """
    And a snippet "Jsx" with:
      | html       | <script src="https://unpkg.com/babel.js"></script> |
      | javascript | console.log(<App />)                               |
    When the snippet "Jsx" is open
    Then the console shows "jsx" as "log"

  Scenario Outline: Capture console output
    Given a snippet "Output" with:
      | javascript | <code> |
    When the snippet "Output" is open
    Then the console shows '<text>' as "<level>"

    Examples:
      | code                                  | text                             | level |
      | console.log("a log")                  | a log                            | log   |
      | console.info("an info")               | an info                          | info  |
      | console.warn("a warning")             | a warning                        | warn  |
      | console.error("an error")             | an error                         | error |
      | Promise.reject(new Error("rejected")) | Unhandled promise rejection      | error |
      | throw new Error("thrown")             | thrown                           | error |
      | setTimeout(() => missing(), 0)        | missing is not defined           | error |
      | console.log({ a: 1 })                 | "a": 1                           | log   |
      | console.log(undefined)                | undefined                        | log   |
      | try { missing() } catch (e) { console.error(e) } | ReferenceError: missing is not defined | error |
      | console.log({ cause: new Error("inner") }) | Error: inner                | log   |
      | console.log(new Map([["a", 1]]))      | Map(1)                           | log   |
      | console.log(new Set(["b"]))           | Set(1)                           | log   |
      | console.log(10n)                      | 10n                              | log   |
      | console.log(document.body)            | <body>                           | log   |
      | let a = ;                             | SyntaxError                      | error |
      | var parent = 1; const Element = 2; console.log({ own: "names" }) | "own": "names" | log |

  Scenario Outline: Capture the console output of the HTML
    Given a snippet "Output" with:
      | html       | <html>              |
      | javascript | console.log("runs") |
    When the snippet "Output" is open
    Then the console shows '<text>' as "<level>"
    And the console shows "runs" as "log"

    Examples:
      | html                                       | text                | level |
      | <script>console.log("from html")</script>  | from html           | log   |
      | <script>boom()</script>                    | boom is not defined | error |

  Scenario Outline: HTML that is not closed
    Given a snippet "Open end" with:
      | html       | <html>                                                                                                |
      | javascript | document.addEventListener("DOMContentLoaded", () => console.log("loaded")); console.log("runs once") |
    When the snippet "Open end" is open
    Then the console shows "loaded" as "log"
    And the console has 2 entries

    Examples:
      | html                |
      | <p>hi</p>           |
      | <p>hi</p><!-- todo  |
      | <textarea>text      |
      | <div><b>bold        |

  Scenario: Functions in event attributes
    Given a snippet "Toggle" with:
      | html       | <button onclick="toggle()">Go</button>        |
      | javascript | function toggle() { console.log("toggled"); } |
    When the snippet "Toggle" is open
    And I choose "Go" in the preview
    Then the console shows "toggled" as "log"

  Scenario: Filter the console
    Given a snippet "Output" with:
      | javascript | console.log("plain");console.warn("careful") |
    When the snippet "Output" is open
    Then the console has 2 entries
    When I choose "warn"
    Then the console shows "careful" as "warn"
    And the console does not show "plain"

  Scenario: Collapse the console
    Given the snippet "Alpha" is open
    When I choose "Console Logger"
    Then the console output is hidden

  Scenario: Clear the console
    Given a snippet "Output" with:
      | javascript | console.log("plain") |
    When the snippet "Output" is open
    Then the console has 1 entries
    When I choose "Clear console"
    Then the console has 0 entries

  Scenario: Limit console memory
    Given a snippet "Flood" with:
      | javascript | for (let i = 0; i < 600; i += 1) console.log("x".repeat(20000)) |
    When the snippet "Flood" is open
    Then the console has 500 entries
    And no console entry is longer than 10000 characters

  Scenario: Resize editor and preview
    Given the snippet "Alpha" is open
    Then the editor takes 50 percent
    When I drag the separator across the preview
    Then the editor takes 70 percent
    When I focus the separator
    And I press "ArrowLeft"
    Then the editor takes 68 percent
    When I press "ArrowRight"
    And I press "ArrowRight"
    Then the editor takes 70 percent
