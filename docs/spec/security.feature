Feature: Security boundaries

  @automated
  Scenario: Reject unknown hosts
    When a request has a Host that is not allowed
    Then the status is 403

  @automated
  Scenario: Allow configured hosts
    Given the host is listed in ALLOWED_HOSTS
    Then the request is accepted

  @automated
  Scenario Outline: Reject foreign origins
    When a state change comes from "<origin>"
    Then the status is 403 and nothing changes

    Examples:
      | origin                   |
      | https://attacker.example |
      | http://localhost:9999    |
      | null                     |

  @automated
  Scenario: Accept allowed origins
    When a request is same-origin or its origin is listed in ALLOWED_ORIGINS
    Then it is accepted

  @automated
  Scenario: Reject cross-site requests without origin
    When a browser sends "Sec-Fetch-Site: cross-site" without Origin
    Then the status is 403

  @automated
  Scenario: Require the token
    Given a token is configured
    When a data route is called without it
    Then the status is 401

  @automated
  Scenario: Public routes
    Given a token is configured
    Then health can be read without it

  @manual
  Scenario: Other public routes
    Given a token is configured
    Then capabilities and docs can be read without it

  @automated
  Scenario: Authenticate before parsing
    Given a token is configured
    When an unauthenticated request has a malformed body
    Then the status is 401

  @automated
  Scenario Outline: Reject unusable bodies
    When a body is <problem>
    Then the status is <status> and the code is "<code>"

    Examples:
      | problem        | status | code              |
      | malformed JSON | 400    | BAD_REQUEST       |
      | over 1 MB      | 413    | PAYLOAD_TOO_LARGE |

  @automated
  Scenario: Limit request rate
    When a client exceeds 120 requests per minute
    Then the status is 429 with Retry-After
    And every response carries rate limit headers

  @manual
  Scenario: Forget old rate limit data
    When the time window has passed
    Then its data is removed

  @manual
  Scenario: Security headers
    Then API responses carry the Helmet headers
    And client pages cannot be framed

  @manual
  Scenario: Isolate snippet code
    When a snippet runs
    Then it has an opaque origin
    And it cannot read application data or storage

  @automated
  Scenario: Restrict preview resources
    Then the preview policy allows only "https:" connections
    And frames, forms and base URL changes are blocked

  @manual
  Scenario: Block local services
    When a snippet calls "http://127.0.0.1"
    Then the browser blocks the request

  @automated
  Scenario: Code cannot leave its container
    When code contains "</script>", "<!--<script>" or "</style>"
    Then the preview document keeps its structure

  @automated
  Scenario: Safe source URLs
    When a source URL is not http or https
    Then it is rejected
