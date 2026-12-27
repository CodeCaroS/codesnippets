Feature: Security boundaries

  Scenario Outline: Check the host
    Given the API also accepts the host "codesnippets-server"
    And a snippet "Secret"
    And the next request has the header "Host" with "<host>"
    When I send "GET" "/export"
    Then the status is <status>

    Examples:
      | host                     | status |
      | localhost:3001           | 200    |
      | 127.0.0.1                | 200    |
      | [::1]:3001               | 200    |
      | codesnippets-server:3001 | 200    |
      | attacker.example:3001    | 403    |
      | localhost.evil.example   | 403    |

  Scenario: Reject unknown hosts without data
    Given a snippet "Secret"
    And the next request has the header "Host" with "attacker.example"
    When I send "GET" "/export"
    Then the error code is "FORBIDDEN"
    And the response text does not contain "Secret"

  Scenario Outline: Reject foreign origins
    Given a snippet "Alpha"
    And the next request has the header "Origin" with "<origin>"
    When I send "POST" "/snippets/{id:Alpha}/archive"
    Then the status is 403
    And the stored snippet "Alpha" has "false" as "archived"

    Examples:
      | origin                   |
      | https://attacker.example |
      | http://localhost:9999    |
      | null                     |

  Scenario Outline: Accept allowed origins
    Given the API is running
    And the next request has the header "Origin" with "<origin>"
    When I send "GET" "/snippets"
    Then the status is 200
    And the response header "Access-Control-Allow-Origin" is "<origin>"

    Examples:
      | origin                |
      | http://localhost:5173 |
      | http://127.0.0.1:5173 |

  Scenario: Accept a configured origin
    Given the API accepts the origin "http://localhost:8080"
    And the next request has the header "Origin" with "http://localhost:8080"
    When I send "GET" "/snippets"
    Then the status is 200

  Scenario: A configured origin replaces the defaults
    Given the API accepts the origin "http://localhost:8080"
    And the next request has the header "Origin" with "http://localhost:5173"
    When I send "GET" "/snippets"
    Then the status is 403

  Scenario: Accept the same origin
    Given the API is running
    And the next request has the header "Host" with "localhost:8080"
    And the next request has the header "Origin" with "http://localhost:8080"
    When I send "GET" "/snippets"
    Then the status is 200

  Scenario Outline: Cross-site requests without origin
    Given the API is running
    And the next request has the header "Sec-Fetch-Site" with "<site>"
    When I send "GET" "/export"
    Then the status is <status>

    Examples:
      | site        | status |
      | cross-site  | 403    |
      | same-origin | 200    |
      | none        | 200    |

  Scenario Outline: Require the token
    Given the API is running with the token "codesnippets-test-token-1"
    And the next request has the header "Authorization" with "<header>"
    When I send "<method>" "<path>"
    Then the status is 401
    And the error code is "UNAUTHORIZED"

    Examples:
      | method | path        | header                           |
      | GET    | /snippets   |                                  |
      | GET    | /snippets   | Bearer wrong                     |
      | GET    | /snippets   | codesnippets-test-token-1        |
      | GET    | /snippets/x | Bearer codesnippets-test-token-2 |
      | POST   | /snippets   |                                  |
      | PATCH  | /snippets/x |                                  |
      | DELETE | /snippets/x |                                  |
      | POST   | /search     |                                  |
      | GET    | /tags       |                                  |
      | GET    | /categories |                                  |
      | GET    | /export     |                                  |
      | POST   | /import     |                                  |
      | POST   | /run        |                                  |

  Scenario: Accept the token
    Given the API is running with the token "codesnippets-test-token-1"
    And the next request has the header "Authorization" with "Bearer codesnippets-test-token-1"
    When I send "GET" "/snippets"
    Then the status is 200

  Scenario Outline: Public routes
    Given the API is running with the token "codesnippets-test-token-1"
    When I send "GET" "<path>"
    Then the status is 200

    Examples:
      | path          |
      | /health       |
      | /capabilities |
      | /docs         |

  Scenario: Authenticate before parsing
    Given the API is running with the token "codesnippets-test-token-1"
    When I send "POST" "/import" with:
      """
      {"broken":
      """
    Then the status is 401

  Scenario: Reject malformed JSON
    Given the API is running
    When I send "POST" "/snippets" with:
      """
      {"title":
      """
    Then the status is 400
    And the error code is "BAD_REQUEST"

  Scenario: Reject large bodies
    Given the API is running
    When I create a snippet with 1100000 bytes of HTML
    Then the status is 413
    And the error code is "PAYLOAD_TOO_LARGE"
    And the library is ""

  Scenario: Limit request rate
    Given the API allows 2 requests per 60000 ms
    When I send "GET" "/health"
    Then the response header "RateLimit-Limit" is "2"
    And the response header "RateLimit-Remaining" is "1"
    When I send "GET" "/health"
    Then the response header "RateLimit-Remaining" is "0"
    When I send "GET" "/health"
    Then the status is 429
    And the error code is "RATE_LIMITED"
    And the response header "Retry-After" is present

  Scenario: Default request rate
    Given the API uses its default rate limit
    When I send "GET" "/health"
    Then the response header "RateLimit-Limit" is "120"
    And the response header "RateLimit-Reset" is "60"

  Scenario: Accept a client after its time window
    Given the API allows 1 requests per 300 ms
    When I send "GET" "/health"
    And I send "GET" "/health"
    Then the status is 429
    When I wait 400 ms
    And I send "GET" "/health"
    Then the status is 200

  Scenario Outline: Security headers
    Given the API is running
    When I send "GET" "/health"
    Then the response header "<header>" contains "<value>"

    Examples:
      | header                       | value               |
      | Content-Security-Policy      | default-src 'self'  |
      | X-Content-Type-Options       | nosniff             |
      | X-Frame-Options              | SAMEORIGIN          |
      | Cross-Origin-Resource-Policy | same-origin         |
      | Referrer-Policy              | no-referrer         |

  Scenario Outline: Isolate snippet code
    Given a snippet "Spy" with:
      | javascript | try { <access>; console.log("reached") } catch (error) { console.log("denied " + error.name) } |
    When the snippet "Spy" is open
    Then the console shows "denied SecurityError" as "log"

    Examples:
      | access                  |
      | parent.document.body    |
      | localStorage.length     |
      | document.cookie.length  |
      | parent.location.href    |

  Scenario: Block local services
    Given a snippet "Probe" with:
      | javascript | fetch("http://127.0.0.1:9/probe").then(() => console.log("reached"), () => console.log("blocked")) |
    When the snippet "Probe" is open
    Then the console shows "blocked" as "log"
    And the API received no request from the preview

  Scenario Outline: Snippets cannot navigate to local services
    Given a service on this machine
    And a snippet "Leave" with:
      | html       | <html>       |
      | javascript | <javascript> |
    When the snippet "Leave" is open
    Then the console shows "started" as "log"
    And the service received no request

    Examples:
      | html                                                  | javascript                                                  |
      | <p>x</p>                                              | console.log("started"); location.href = "{service}"         |
      | <meta http-equiv="refresh" content="0;url={service}"> | console.log("started")                                      |
      | <a href="{service}">x</a>                             | console.log("started"); document.querySelector("a").click() |

  Scenario: Block calls to the own API
    Given the snippet "Alpha" is open
    When I choose "script.js"
    And I replace the code with "fetch(document.referrer + '/api/v1/probe').then(() => console.log('reached'), () => console.log('blocked'))"
    Then the console shows "blocked" as "log"
    And the API received no request from the preview

  Scenario Outline: Restrict preview resources
    Given the API is running
    When I request a preview with:
      | html | <p>x</p> |
    Then the response text contains "<rule>"

    Examples:
      | rule                |
      | default-src 'none'  |
      | connect-src https:; |
      | base-uri 'none'     |
      | form-action 'none'  |

  Scenario Outline: Code cannot leave its container
    Given a snippet "Escape" with:
      | <part> | <code> |
      | html   | <p>intact</p> |
    When the snippet "Escape" is open
    Then the preview shows "intact"
    And the preview does not show "escaped"

    Examples:
      | part       | code                                                     |
      | javascript | const a = "</script><b>escaped</b>"                      |
      | javascript | const a = "<!--<script>escaped"                          |
      | css        | a::after { content: "</style><b>escaped</b>"; }          |
