package models

import (
	"context"
	"time"

	"go.laravel.com/auth"
)

type Collection struct {
	ID          int64     `json:"id"`
	UserID      int64     `json:"user_id"`
	Name        string    `json:"name"`
	Description *string   `json:"description"`
	Color       *string   `json:"color"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`

	User            *User       `json:"user,omitzero" model:"belongs_to"`
	Queries         []Query     `json:"queries,omitzero" model:"has_many"`
	Dashboards      []Dashboard `json:"dashboards,omitzero" model:"has_many"`
	QueriesCount    *int        `json:"queries_count,omitzero" model:"count"`
	DashboardsCount *int        `json:"dashboards_count,omitzero" model:"count"`
}

func (Collection) TableName() string {
	return "collections"
}

func ViewCollection(collection *Collection) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeCollectionOwner(user, collection)
	}
}

func UpdateCollection(collection *Collection) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeCollectionOwner(user, collection)
	}
}

func DeleteCollection(collection *Collection) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeCollectionOwner(user, collection)
	}
}

func authorizeCollectionOwner(user *User, collection *Collection) error {
	if user == nil || collection == nil || user.ID != collection.UserID {
		return auth.DenyAsNotFound()
	}

	return nil
}

