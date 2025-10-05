/*
  # Fix family histories RLS policies for anonymous access

  ## Overview
  This migration updates the Row Level Security policies on the family_histories table
  to allow anonymous (non-authenticated) users to perform all operations.

  ## Changes
  - Drop existing restrictive policies that require authentication
  - Create new policies allowing both anonymous and authenticated users
  - Maintains RLS enabled for security structure while allowing public access

  ## Security Changes
  - Allow anonymous users (anon) to read all family histories
  - Allow anonymous users (anon) to insert new family histories
  - Allow anonymous users (anon) to update existing family histories
  - Allow anonymous users (anon) to delete family histories

  ## Notes
  - This change enables the application to work without requiring user authentication
  - Suitable for family tree applications where data should be openly accessible
  - RLS remains enabled to maintain security structure and allow future refinements
*/

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Authenticated users can view all family histories" ON family_histories;
DROP POLICY IF EXISTS "Authenticated users can create family histories" ON family_histories;
DROP POLICY IF EXISTS "Authenticated users can update family histories" ON family_histories;
DROP POLICY IF EXISTS "Authenticated users can delete family histories" ON family_histories;

-- Create new policies allowing anonymous and authenticated users

-- Allow all users to read family histories
CREATE POLICY "Anyone can view family histories"
  ON family_histories
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Allow all users to insert new family histories
CREATE POLICY "Anyone can create family histories"
  ON family_histories
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Allow all users to update family histories
CREATE POLICY "Anyone can update family histories"
  ON family_histories
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Allow all users to delete family histories
CREATE POLICY "Anyone can delete family histories"
  ON family_histories
  FOR DELETE
  TO anon, authenticated
  USING (true);