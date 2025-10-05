import { useState, useEffect } from 'react';
import { supabase, FamilyMember, FamilyHistory } from '../lib/supabase';
import { BookOpen, Save, X } from 'lucide-react';

interface EditFamilyHistoryFormProps {
  onClose: () => void;
  onSuccess: () => void;
  members: FamilyMember[];
  histories: FamilyHistory[];
}

export function EditFamilyHistoryForm({ onClose, onSuccess, members, histories }: EditFamilyHistoryFormProps) {
  const [familyName, setFamilyName] = useState('');
  const [historyText, setHistoryText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uniqueFamilyNames = Array.from(new Set(members.map(m => m.last_name))).sort();

  useEffect(() => {
    if (familyName) {
      const existingHistory = histories.find(h => h.family_name === familyName);
      if (existingHistory) {
        setHistoryText(existingHistory.history_text);
      } else {
        setHistoryText('');
      }
    }
  }, [familyName, histories]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!familyName || !historyText) {
      setError('Veuillez remplir tous les champs');
      return;
    }

    setIsSubmitting(true);

    try {
      const existingHistory = histories.find(h => h.family_name === familyName);

      if (existingHistory) {
        const { error: updateError } = await supabase
          .from('family_histories')
          .update({ history_text: historyText, updated_at: new Date().toISOString() })
          .eq('id', existingHistory.id);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('family_histories')
          .insert([{ family_name: familyName, history_text: historyText }]);

        if (insertError) throw insertError;
      }

      onSuccess();
      onClose();
    } catch (err) {
      console.error('Error saving family history:', err);
      setError('Erreur lors de la sauvegarde de l\'histoire familiale');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[80] p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <BookOpen size={28} />
              <h2 className="text-2xl font-bold">Modifier l'histoire de la famille</h2>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:bg-white hover:bg-opacity-20 rounded-full p-2 transition-colors"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Nom de famille <span className="text-red-500">*</span>
            </label>
            <select
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-lg"
              required
            >
              <option value="">Sélectionnez un nom de famille</option>
              {uniqueFamilyNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                  {histories.find(h => h.family_name === name) && ' (Histoire existante)'}
                </option>
              ))}
            </select>
            <p className="text-sm text-gray-500 mt-1">
              Choisissez le nom de famille pour lequel vous souhaitez écrire ou modifier l'histoire
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Histoire de la famille <span className="text-red-500">*</span>
            </label>
            <textarea
              value={historyText}
              onChange={(e) => setHistoryText(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              rows={12}
              placeholder="Racontez l'histoire de cette famille, ses origines, ses migrations, ses traditions, etc."
              required
            />
            <p className="text-sm text-gray-500 mt-1">
              Cette histoire sera visible pour tous les membres portant ce nom de famille
            </p>
          </div>
        </form>

        <div className="bg-gray-50 px-6 py-4 flex justify-end gap-3 border-t border-gray-200">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors font-semibold"
            disabled={isSubmitting}
          >
            Annuler
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={isSubmitting}
          >
            <Save size={18} />
            {isSubmitting ? 'Sauvegarde...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}
