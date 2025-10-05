import { useState } from 'react';
import { supabase, FamilyMember } from '../lib/supabase';
import { X, BookText } from 'lucide-react';

interface AddMemberNoteFormProps {
  onClose: () => void;
  onSuccess: () => void;
  aboutMember: FamilyMember;
  members: FamilyMember[];
}

export function AddMemberNoteForm({ onClose, onSuccess, aboutMember, members }: AddMemberNoteFormProps) {
  const [noteText, setNoteText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!noteText.trim()) {
      setError('Veuillez écrire l\'histoire');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const { error: insertError } = await supabase
        .from('member_notes')
        .insert({
          about_member_id: aboutMember.id,
          written_by_member_id: aboutMember.id,
          note_text: noteText.trim()
        });

      if (insertError) throw insertError;

      onSuccess();
      onClose();
    } catch (err) {
      console.error('Erreur lors de l\'ajout de l\'histoire:', err);
      setError('Erreur lors de l\'ajout de l\'histoire');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[80]">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BookText className="text-blue-600" size={24} />
            <div>
              <h2 className="text-xl font-bold text-gray-800">Modifier son histoire</h2>
              <p className="text-sm text-gray-500">
                {aboutMember.first_name} {aboutMember.last_name}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Son Histoire *
              </label>
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent min-h-[200px]"
                placeholder="Écrivez l'histoire de cette personne..."
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                Partagez les souvenirs, anecdotes ou informations importantes
              </p>
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-semibold"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
