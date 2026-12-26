package domain

import "context"

// RemoteSpecItem describes a specification available from an external document store (e.g., SharePoint).
type RemoteSpecItem struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	VersionTag string     `json:"versionTag,omitempty"`
	Format     SpecFormat `json:"format"`
	ModifiedBy string     `json:"modifiedBy,omitempty"`
	UpdatedAt  string     `json:"updatedAt"`
}

// SpecSourceProvider defines the future extension port for external specification repositories
// such as Microsoft SharePoint document libraries. The MVP runs completely offline without
// invoking network providers.
type SpecSourceProvider interface {
	Name() string
	ListSpecs(ctx context.Context) ([]RemoteSpecItem, error)
	FetchSpec(ctx context.Context, remoteID string) (fileName string, rawContent string, err error)
}

// AnnouncementPayload encapsulates a generated API change announcement ready for team channels.
type AnnouncementPayload struct {
	Title        string `json:"title"`
	MarkdownBody string `json:"markdownBody"`
	HasBreaking  bool   `json:"hasBreaking"`
}

// AnnouncementPublisher defines the future extension port for posting API change summaries
// directly to collaboration channels such as Microsoft Teams Incoming Webhooks or Microsoft Graph.
type AnnouncementPublisher interface {
	Name() string
	Publish(ctx context.Context, payload AnnouncementPayload) error
}
