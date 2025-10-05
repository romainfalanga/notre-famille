import { useEffect, useState } from 'react';
import { supabase, FamilyMember, FamilyRelationship, MigrationLocation, FamilyHistory, MemberNote } from '../lib/supabase';

export function useFamilyData() {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [relationships, setRelationships] = useState<FamilyRelationship[]>([]);
  const [locations, setLocations] = useState<MigrationLocation[]>([]);
  const [histories, setHistories] = useState<FamilyHistory[]>([]);
  const [memberNotes, setMemberNotes] = useState<MemberNote[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [membersResult, relationshipsResult, locationsResult, historiesResult, notesResult] = await Promise.all([
        supabase.from('family_members').select('*').order('created_at'),
        supabase.from('family_relationships').select('*'),
        supabase.from('migration_locations').select('*').order('family_member_id, order_index'),
        supabase.from('family_histories').select('*').order('family_name'),
        supabase.from('member_notes').select('*').order('created_at'),
      ]);

      if (membersResult.data) setMembers(membersResult.data);
      if (relationshipsResult.data) setRelationships(relationshipsResult.data);
      if (locationsResult.data) setLocations(locationsResult.data);
      if (historiesResult.data) setHistories(historiesResult.data);
      if (notesResult.data) setMemberNotes(notesResult.data);
    } catch (error) {
      console.error('Error fetching family data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return { members, relationships, locations, histories, memberNotes, loading, refetch: fetchData };
}
