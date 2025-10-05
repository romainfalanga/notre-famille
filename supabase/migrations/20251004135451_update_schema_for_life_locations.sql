/*
  # Update schema for comprehensive life locations tracking

  ## Overview
  This migration updates the database schema to properly track all life locations for family members,
  including birth place, current location, places lived, and death place. It also fixes RLS policies
  to allow anonymous access.

  ## Changes to Tables
  
  ### Updates to `migration_locations` table
  - Add `location_type` field to distinguish between different types of locations:
    - 'birth' - Birth location
    - 'lived' - Place where person lived
    - 'current' - Current residence
    - 'death' - Place of death
  - Add `duration_years` field to track how long person lived at each location
  - Add `notes` field for additional information about the location

  ## Security Changes
  - Update RLS policies on family_members, family_relationships, and migration_locations
  - Change from 'authenticated' to 'anon, authenticated' to allow anonymous access
  - This enables the application to work without requiring user login

  ## Notes
  - The location_type field helps organize different types of locations
  - Duration tracking allows better historical understanding
  - Anonymous access makes the app easier to use for family members
*/

-- Add new columns to migration_locations table
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'migration_locations' AND column_name = 'location_type'
  ) THEN
    ALTER TABLE migration_locations 
    ADD COLUMN location_type text DEFAULT 'lived' CHECK (location_type IN ('birth', 'lived', 'current', 'death'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'migration_locations' AND column_name = 'duration_years'
  ) THEN
    ALTER TABLE migration_locations 
    ADD COLUMN duration_years numeric;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'migration_locations' AND column_name = 'notes'
  ) THEN
    ALTER TABLE migration_locations 
    ADD COLUMN notes text;
  END IF;
END $$;

-- Drop existing restrictive policies for family_members
DROP POLICY IF EXISTS "Authenticated users can insert family members" ON family_members;
DROP POLICY IF EXISTS "Authenticated users can update family members" ON family_members;
DROP POLICY IF EXISTS "Authenticated users can delete family members" ON family_members;

-- Create new policies allowing anonymous and authenticated users for family_members
CREATE POLICY "Anyone can insert family members"
  ON family_members FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can update family members"
  ON family_members FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete family members"
  ON family_members FOR DELETE
  TO anon, authenticated
  USING (true);

-- Drop existing restrictive policies for family_relationships
DROP POLICY IF EXISTS "Authenticated users can insert relationships" ON family_relationships;
DROP POLICY IF EXISTS "Authenticated users can update relationships" ON family_relationships;
DROP POLICY IF EXISTS "Authenticated users can delete relationships" ON family_relationships;

-- Create new policies allowing anonymous and authenticated users for family_relationships
CREATE POLICY "Anyone can insert relationships"
  ON family_relationships FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can update relationships"
  ON family_relationships FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete relationships"
  ON family_relationships FOR DELETE
  TO anon, authenticated
  USING (true);

-- Drop existing restrictive policies for migration_locations
DROP POLICY IF EXISTS "Authenticated users can insert migration locations" ON migration_locations;
DROP POLICY IF EXISTS "Authenticated users can update migration locations" ON migration_locations;
DROP POLICY IF EXISTS "Authenticated users can delete migration locations" ON migration_locations;

-- Create new policies allowing anonymous and authenticated users for migration_locations
CREATE POLICY "Anyone can insert migration locations"
  ON migration_locations FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can update migration locations"
  ON migration_locations FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete migration locations"
  ON migration_locations FOR DELETE
  TO anon, authenticated
  USING (true);

-- Create index on location_type for faster filtering
CREATE INDEX IF NOT EXISTS idx_migration_locations_type ON migration_locations(location_type);