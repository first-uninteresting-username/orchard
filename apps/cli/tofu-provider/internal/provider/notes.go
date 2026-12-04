package provider

import (
	"context"
	"net/http"
	"strings"
	"unicode"

	"github.com/hashicorp/terraform-plugin-framework/resource/schema"
	"github.com/hashicorp/terraform-plugin-framework/resource/schema/planmodifier"
	"github.com/hashicorp/terraform-plugin-framework/resource/schema/stringplanmodifier"
	"github.com/hashicorp/terraform-plugin-framework/types"

	"github.com/hackclub/orchard/cli/internal/api"
)

func notesAttribute(kind string) schema.StringAttribute {
	return schema.StringAttribute{
		Description: "Markdown notes kept on the " + kind + " for the people and agents who run it. " +
			"Leave it unset to let the dashboard, CLI and agents edit the notes freely; once set here, " +
			"OpenTofu owns them and reverts other edits. An empty string clears them. Never store secrets here.",
		Optional:      true,
		Computed:      true,
		PlanModifiers: []planmodifier.String{stringplanmodifier.UseStateForUnknown()},
	}
}

func fillNotes(current types.String, raw map[string]any) types.String {
	server := str(raw, "notes")
	if !current.IsNull() && !current.IsUnknown() && strings.TrimRightFunc(current.ValueString(), unicode.IsSpace) == server {
		return current
	}
	if server == "" {
		return types.StringNull()
	}
	return types.StringValue(server)
}

func notesChanged(plan, state types.String) bool {
	if plan.IsNull() || plan.IsUnknown() {
		return false
	}
	return strings.TrimRightFunc(plan.ValueString(), unicode.IsSpace) !=
		strings.TrimRightFunc(state.ValueString(), unicode.IsSpace)
}

func writeNotes(ctx context.Context, c *api.Client, collection, id string, notes types.String) (any, error) {
	var body any
	if v := notes.ValueString(); strings.TrimSpace(v) != "" {
		body = v
	}
	var raw map[string]any
	if err := send(ctx, c, http.MethodPatch, "/"+collection+"/"+esc(id)+"/notes", map[string]any{"notes": body}, &raw); err != nil {
		return nil, err
	}
	return raw["notes"], nil
}
