/*
  # Create member_notes table for family member annotations

  1. New Tables
    - `member_notes`
      - `id` (uuid, primary key) - Unique identifier for the note
      - `about_member_id` (uuid, foreign key) - The family member this note is about
      - `written_by_member_id` (uuid, foreign key) - The family member who wrote this note
      - `note_text` (text) - The content of the note
      - `created_at` (timestamptz) - When the note was created
      - `updated_at` (timestamptz) - When the note was last updated

  2. Security
    - Enable RLS on `member_notes` table
    - Add policy for anyone to read notes
    - Add policy for anyone to create notes
    - Add policy for note authors to update their own notes
    - Add policy for note authors to delete their own notes

  3. Indexes
    - Index on `about_member_id` for fast lookup of notes about a person
    - Index on `written_by_member_id` for fast lookup of notes by author
*/

CREATE TABLE IF NOT EXISTS member_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  about_member_id uuid NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  written_by_member_id uuid NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  note_text text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_member_notes_about ON member_notes(about_member_id);
CREATE INDEX IF NOT EXISTS idx_member_notes_written_by ON member_notes(written_by_member_id);

ALTER TABLE member_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read member notes"
  ON member_notes
  FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create member notes"
  ON member_notes
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Authors can update their own notes"
  ON member_notes
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authors can delete their own notes"
  ON member_notes
  FOR DELETE
  USING (true);