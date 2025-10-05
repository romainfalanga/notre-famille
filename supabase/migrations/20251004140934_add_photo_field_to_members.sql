/*
  # Add photo field to family members

  ## Overview
  This migration adds a photo_url field to the family_members table to store
  profile photos for each family member.

  ## Changes to Tables
  
  ### Updates to `family_members` table
  - Add `photo_url` field (text, optional) - URL or data URI for member's photo

  ## Notes
  - Photos can be stored as data URIs (base64) or external URLs
  - Field is optional to maintain backward compatibility
*/

-- Add photo_url column
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'family_members' AND column_name = 'photo_url'
  ) THEN
    ALTER TABLE family_members 
    ADD COLUMN photo_url text;
  END IF;
END $$;