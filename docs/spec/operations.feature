Feature: Configuration, storage and containers

  Scenario Outline: Safe defaults
    When the configuration is empty
    Then the setting "<name>" is "<value>"

    Examples:
      | name           | value     |
      | host           | 127.0.0.1 |
      | port           | 3001      |
      | apiToken       | undefined |
      | allowedHosts   |           |
      | allowedOrigins | undefined |

  Scenario: Lists in the configuration
    When the configuration has:
      | ALLOWED_HOSTS   | one, two                             |
      | ALLOWED_ORIGINS | http://localhost:1,http://localhost:2 |
    Then the setting "allowedHosts" is "one,two"
    And the setting "allowedOrigins" is "http://localhost:1,http://localhost:2"

  Scenario Outline: Reject invalid configuration
    When the server starts with "<value>" as "<variable>"
    Then it exits with an error about "<message>"

    Examples:
      | variable               | value       | message                     |
      | PORT                   | abc         | PORT must be an integer     |
      | PORT                   | 0           | PORT must be an integer     |
      | PORT                   | 65536       | PORT must be an integer     |
      | CODESNIPPETS_API_TOKEN | short       | at least 24 characters      |
      | HOST                   | 0.0.0.0     | HOST must stay on loopback  |
      | HOST                   | 192.168.1.1 | HOST must stay on loopback  |

  Scenario: Container network
    When the configuration has:
      | HOST                    | 0.0.0.0 |
      | ALLOW_NON_LOOPBACK_HOST | true    |
    Then the setting "host" is "0.0.0.0"

  Scenario: Forget old rate limit data
    When a client was limited and its time window has passed
    Then the client is accepted again

  Scenario: Prepare the database
    When the server starts with a database in a missing folder
    Then the database exists and snippets can be listed

  Scenario: Upgrade an existing database
    Given an old database without source URLs contains "Old snippet"
    When the server starts with that database
    Then "Old snippet" is readable with an empty source URL

  @docker
  Scenario: Warn about missing protection
    Given the server container runs
    Then its log contains "Listening beyond loopback without CODESNIPPETS_API_TOKEN"

  @docker
  Scenario: Run without privileges
    Given the server container runs
    Then its process runs as user 1000

  @docker
  Scenario: Take over an old volume
    Given the server container uses a volume that belongs to root
    Then a snippet can be stored and read

  @docker
  Scenario: Stop cleanly
    Given the server container runs
    When the container is stopped
    Then it exits with code 0 within 10 seconds

  @docker
  Scenario: Container health
    Given the API does not answer in the server container
    Then the container becomes "unhealthy"

  @docker
  Scenario: Client container
    Given the client and server containers run
    Then the client serves the application at "/"
    And the client serves the application at "/settings"
    And the client serves the application at "/snippets/any"
    And the client sends the header "Content-Security-Policy" with "frame-ancestors 'none'"
    And the client sends the header "X-Content-Type-Options" with "nosniff"
    And the browser shows the workspace of the container
    And a snippet saved in the container browser is stored
