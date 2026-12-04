package cmd

import (
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/hackclub/orchard/cli/internal/exitcode"
	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

func notesCmd(kind, collection string) *cobra.Command {
	notesPath := func(id string) string {
		return "/" + collection + "/" + url.PathEscape(id) + "/notes"
	}
	itemPath := func(id string) string {
		return "/" + collection + "/" + url.PathEscape(id)
	}
	c := &cobra.Command{
		Use:   "notes",
		Short: "Read or replace the Markdown notes kept on a " + kind,
		Long: "Notes are free-form Markdown that people and agents keep about how a " + kind +
			" is set up and operated. Everyone who can view the project can read them, so never store secrets in them.",
	}

	get := &cobra.Command{
		Use:   "get <id>",
		Short: "Print the notes",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			var raw map[string]any
			if err := cl.GetJSON(cmd.Context(), itemPath(args[0]), &raw); err != nil {
				return err
			}
			notes, _ := raw["notes"].(string)
			if fmtFlag() == output.FormatJSON {
				return output.JSON(map[string]any{"id": args[0], "notes": notesValue(notes)})
			}
			if notes == "" {
				output.Println(output.Dim(kind + " " + args[0] + " has no notes"))
				return nil
			}
			output.Println(notes)
			return nil
		},
	}

	var file string
	set := &cobra.Command{
		Use:   "set <id> [text]",
		Short: "Replace the notes with text, a file (--file) or stdin (--file -)",
		Args:  cobra.RangeArgs(1, 2),
		RunE: func(cmd *cobra.Command, args []string) error {
			text, err := notesInput(args, file)
			if err != nil {
				return err
			}
			return sendNotes(cmd, notesPath(args[0]), text, kind+" notes updated for "+args[0])
		},
	}
	set.Flags().StringVarP(&file, "file", "f", "", "read the notes from a file, or - for stdin")

	clearCmd := &cobra.Command{
		Use:   "clear <id>",
		Short: "Remove the notes",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			if err := output.Confirm("Remove the notes on "+kind+" "+args[0]+"?", yesFlag); err != nil {
				return err
			}
			return sendNotes(cmd, notesPath(args[0]), "", kind+" notes cleared for "+args[0])
		},
	}

	c.AddCommand(get, set, clearCmd)
	return c
}

func notesInput(args []string, file string) (string, error) {
	switch {
	case len(args) == 2 && file != "":
		return "", &exitcode.UsageError{Err: errors.New("pass the notes as text or with --file, not both")}
	case len(args) == 2:
		return args[1], nil
	case file == "-":
		b, err := io.ReadAll(os.Stdin)
		return string(b), err
	case file != "":
		b, err := os.ReadFile(file)
		if err != nil {
			return "", &exitcode.UsageError{Err: err}
		}
		return string(b), nil
	default:
		return "", &exitcode.UsageError{Err: errors.New("pass the notes as text, with --file <path>, or with --file - for stdin")}
	}
}

func sendNotes(cmd *cobra.Command, path, text, done string) error {
	cl, _, err := client()
	if err != nil {
		return err
	}
	var raw map[string]any
	if err := cl.Send(cmd.Context(), http.MethodPatch, path, map[string]any{"notes": notesValue(text)}, &raw); err != nil {
		return err
	}
	if fmtFlag() == output.FormatJSON {
		return output.JSON(map[string]any{"id": raw["id"], "notes": raw["notes"]})
	}
	output.Successf("%s", done)
	return nil
}

func notesValue(s string) any {
	if strings.TrimSpace(s) == "" {
		return nil
	}
	return s
}
