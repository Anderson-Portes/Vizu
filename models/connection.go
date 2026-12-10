package models

import (
	"context"
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/crypt"
)

const (
	DRIVER_POSTGRES  = "postgres"
	DRIVER_MYSQL     = "mysql"
	DRIVER_MARIADB   = "mariadb"
	DRIVER_SQLITE    = "sqlite"
	DRIVER_CSV       = "csv"
	DRIVER_EXCEL     = "excel"
	DRIVER_JSON      = "json"
	TEST_STATUS_OK   = "ok"
	TEST_STATUS_FAIL = "error"
)

var DRIVER_DEFAULT_PORTS = map[string]int{
	DRIVER_POSTGRES: 5432,
	DRIVER_MYSQL:    3306,
	DRIVER_MARIADB:  3306,
}

var FILE_DRIVERS = map[string]bool{
	DRIVER_CSV:   true,
	DRIVER_EXCEL: true,
	DRIVER_JSON:  true,
}

type Connection struct {
	ID             int64                    `json:"id"`
	UserID         int64                    `json:"user_id"`
	Name           string                   `json:"name"`
	Driver         string                   `json:"driver"`
	Host           *string                  `json:"host"`
	Port           *int                     `json:"port"`
	DatabaseName   string                   `json:"database_name"`
	SourceFilename *string                  `json:"source_filename"`
	Username       *string                  `json:"username"`
	Password       *crypt.Encrypted[string] `json:"-" db:"password"`
	SSLMode        *string                  `json:"ssl_mode"`
	LastTestedAt   *time.Time               `json:"last_tested_at"`
	LastTestStatus *string                  `json:"last_test_status"`
	LastTestError  *string                  `json:"last_test_error"`
	CreatedAt      time.Time                `json:"created_at"`
	UpdatedAt      time.Time                `json:"updated_at"`

	User *User `json:"user,omitzero" model:"belongs_to"`
}

func IsNetworkDriver(driver string) bool {
	_, ok := DRIVER_DEFAULT_PORTS[driver]

	return ok
}

func IsFileDriver(driver string) bool {
	return FILE_DRIVERS[driver]
}

func DefaultPort(driver string) int {
	return DRIVER_DEFAULT_PORTS[driver]
}

func (c Connection) PlainPassword() string {
	if c.Password == nil {
		return ""
	}

	return c.Password.Value
}

func ViewConnection(conn *Connection) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeConnectionOwner(user, conn)
	}
}

func UpdateConnection(conn *Connection) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeConnectionOwner(user, conn)
	}
}

func DeleteConnection(conn *Connection) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeConnectionOwner(user, conn)
	}
}

func authorizeConnectionOwner(user *User, conn *Connection) error {
	if user == nil || conn == nil || user.ID != conn.UserID {
		return auth.DenyAsNotFound()
	}

	return nil
}
