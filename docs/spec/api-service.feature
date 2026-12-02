Feature: Service API
  All paths are relative to "/api/v1".

  @automated @op-getHealth
  Scenario: Healthy service
    When I GET "/health"
    Then the status is 200 and the database is "connected"

  @automated @op-getHealth
  Scenario: Database unavailable
    Given the database is closed
    When I GET "/health"
    Then the status is 503 and the service is "degraded"

  @automated @op-getCapabilities
  Scenario: Discover capabilities
    When I GET "/capabilities"
    Then the API version, features and limits are returned

  @automated @op-getDocs
  Scenario: Read the API document
    When I GET "/docs"
    Then an OpenAPI 3.1 document is returned
    And every documented operation exists
    And its limits are those that validate requests

  @automated
  Scenario: Legacy addresses
    When I use a route under "/api" without a version
    Then it behaves like the route under "/api/v1"

  @automated
  Scenario: Request identity
    When I send a valid X-Request-ID
    Then it is returned in the header and in errors

  @manual
  Scenario: Generated request identity
    When I send no or an invalid X-Request-ID
    Then the server generates one

  @manual
  Scenario: API version header
    Then every response carries "X-CodeSnippets-API-Version: 1"

  @automated
  Scenario: Unknown route
    When I request an unknown route
    Then the status is 404 with a JSON error

  @manual
  Scenario: Unexpected server error
    When an unexpected error occurs
    Then the status is 500 without internal details
