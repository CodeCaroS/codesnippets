Feature: Service API
  All paths are relative to "/api/v1".

  @op-getHealth
  Scenario: Healthy service
    Given the API is running
    When I send "GET" "/health"
    Then the status is 200
    And the response field "status" is "ok"
    And the response field "database" is "connected"
    And the response field "apiVersion" is "1"

  @op-getHealth
  Scenario: Database unavailable
    Given the database is unavailable
    When I send "GET" "/health"
    Then the status is 503
    And the response field "status" is "degraded"
    And the response field "database" is "disconnected"

  @op-getCapabilities
  Scenario: Discover capabilities
    Given the API is running
    When I send "GET" "/capabilities"
    Then the status is 200
    And the response field "apiVersion" is "1"
    And the response field "maxSnippetSize" is "1000000"
    And the response field "maxPreviewSize" is "1000000"
    And the response field "previewRuntimes" equals:
      """
      ["html","css","javascript"]
      """
    And the response field "features" equals:
      """
      {"create":true,"update":true,"delete":true,"duplicate":true,"archive":true,"favorite":true,"search":true,"preview":true,
       "import":true,"export":true,"sharing":false,"revisions":false,"multiFile":false,"aiMetadata":true}
      """

  @op-getDocs
  Scenario: Read the API document
    Given the API is running
    When I send "GET" "/docs"
    Then the status is 200
    And the response field "openapi" is "3.1.0"
    And the response field "components.schemas.CreateSnippet.properties.title.maxLength" is "500"
    And every documented operation exists

  Scenario Outline: Legacy addresses
    Given a snippet "Alpha"
    Then the legacy and the versioned address answer "<path>" alike

    Examples:
      | path          |
      | /health       |
      | /capabilities |
      | /docs         |
      | /snippets     |
      | /tags         |
      | /categories   |

  Scenario Outline: Request identity
    Given the API is running
    And the next request has the header "X-Request-ID" with "<sent>"
    When I send "GET" "/snippets/missing"
    Then the response header "X-Request-ID" is "<sent>"
    And the response field "error.requestId" is "<sent>"

    Examples:
      | sent                |
      | personal-os-run-123 |

  Scenario: Generated request identity
    Given the API is running
    When I send "GET" "/health"
    Then the response header "X-Request-ID" is present

  Scenario: Replaced request identity
    Given the API is running
    And the next request has the header "X-Request-ID" with "not valid"
    When I send "GET" "/health"
    Then the response header "X-Request-ID" is not "not valid"

  Scenario Outline: API version header
    Given the API is running
    When I send "GET" "<path>"
    Then the response header "X-CodeSnippets-API-Version" is "1"

    Examples:
      | path              |
      | /health           |
      | /snippets/missing |
      | /unknown          |

  Scenario: Unknown route
    Given the API is running
    When I send "GET" "/unknown"
    Then the status is 404
    And the error code is "NOT_FOUND"

  Scenario: Unexpected server error
    Given the database is unavailable
    When I send "GET" "/snippets"
    Then the status is 500
    And the error code is "INTERNAL_SERVER_ERROR"
    And the response field "error.message" is "Something went wrong"
    And the response text does not contain "database"
