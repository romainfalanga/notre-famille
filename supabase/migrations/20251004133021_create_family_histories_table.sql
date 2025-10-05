/*
  # Create family histories table

  ## Overview
  This migration creates a new table to store family history narratives for different family names (last names).
  Users can document the history and story of each family branch, which will be displayed when viewing family members.

  ## New Tables
  
  ### `family_histories`
  - `id` (uuid, primary key): Unique identifier for each family history entry
  - `family_name` (text, unique, not null): The family last name this history belongs to
  - `history_text` (text, not null): The narrative text describing the family's history
  - `created_at` (timestamptz): Timestamp when the history was created
  - `updated_at` (timestamptz): Timestamp when the history was last updated

  ## Security
  - Enable RLS on `family_histories` table
  - Add policy for authenticated users to read all family histories
  - Add policy for authenticated users to insert new family histories
  - Add policy for authenticated users to update existing family histories
  - Add policy for authenticated users to delete family histories

  ## Notes
  - The `family_name` field is unique to ensure only one history per family name
  - The `history_text` field stores the complete narrative about the family
  - Updated timestamps are automatically managed via trigger
*/

-- Create family_histories table
CREATE TABLE IF NOT EXISTS family_histories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_name text UNIQUE NOT NULL,
  history_text text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE family_histories ENABLE ROW LEVEL SECURITY;

-- RLS Policies for family_histories

-- Allow authenticated users to read all family histories
CREATE POLICY "Authenticated users can view all family histories"
  ON family_histories
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow authenticated users to insert new family histories
CREATE POLICY "Authenticated users can create family histories"
  ON family_histories
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update family histories
CREATE POLICY "Authenticated users can update family histories"
  ON family_histories
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete family histories
CREATE POLICY "Authenticated users can delete family histories"
  ON family_histories
  FOR DELETE
  TO authenticated
  USING (true);

-- Create trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_family_histories_updated_at
  BEFORE UPDATE ON family_histories
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create index on family_name for faster lookups
CREATE INDEX IF NOT EXISTS idx_family_histories_family_name ON family_histories(family_name);