Feature: Configuration, storage and containers

  @automated
  Scenario: Safe defaults
    Given no configuration
    Then the server listens on 127.0.0.1:3001

  @automated
  Scenario Outline: Reject invalid configuration
    When <variable> is <value>
    Then the server does not start

    Examples:
      | variable               | value                                          |
      | PORT                   | not a valid port                               |
      | CODESNIPPETS_API_TOKEN | shorter than 24 characters                     |
      | HOST                   | not loopback and not explicitly allowed        |

  @automated
  Scenario: Container network
    Given ALLOW_NON_LOOPBACK_HOST is "true"
    Then HOST may be 0.0.0.0

  @manual
  Scenario: Warn about missing protection
    Given the server listens beyond loopback without a token
    Then it logs a warning at startup

  @manual
  Scenario: Prepare the database
    When the server starts with a new database path
    Then folders and tables are created

  @manual
  Scenario: Upgrade an existing database
    Given the database has no source URL column
    When the server starts
    Then the column is added and data is kept

  @manual
  Scenario: Stop cleanly
    When the server receives SIGINT or SIGTERM
    Then it stops accepting requests and closes the database
    And it exits after at most 5 seconds

  @manual
  Scenario: Run without privileges
    When the server container starts
    Then the process runs as "node"

  @manual
  Scenario: Take over an old volume
    Given the volume belongs to root
    When the server container starts
    Then the data remains readable and writable

  @manual
  Scenario: Container health
    Given the database is unavailable
    Then the container becomes unhealthy

  @manual
  Scenario: Client container
    When I open the client container
    Then pages are served for every application address
    And "/api" is forwarded to "codesnippets-server"
