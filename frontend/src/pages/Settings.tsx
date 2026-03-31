import { useState, useEffect } from 'react';
import {
  getSettings,
  updateSettings,
  updateKnowledge,
  getKnowledgeCount,
} from '../api/client';

export default function Settings() {
  const [systemPrompt, setSystemPrompt] = useState('');
  const [tone, setTone] = useState('casual');
  const [knowledgeContent, setKnowledgeContent] = useState('');
  const [knowledgeCount, setKnowledgeCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadSettings();
    loadKnowledgeCount();
  }, []);

  const loadSettings = async () => {
    const settings = await getSettings();
    setSystemPrompt(settings.system_prompt || '');
    setTone(settings.tone || 'casual');
  };

  const loadKnowledgeCount = async () => {
    try {
      const data = await getKnowledgeCount();
      setKnowledgeCount(data.count);
    } catch {
      setKnowledgeCount(0);
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      await updateSettings({ system_prompt: systemPrompt, tone });
      setMessage('Settings saved');
      setTimeout(() => setMessage(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadKnowledge = async (reset: boolean) => {
    if (!knowledgeContent.trim()) return;
    setUploading(true);
    try {
      const result = await updateKnowledge(knowledgeContent, reset);
      setMessage(`Knowledge updated: ${result.chunks_added} chunks added (${result.total_documents} total)`);
      setKnowledgeContent('');
      await loadKnowledgeCount();
      setTimeout(() => setMessage(''), 5000);
    } catch {
      setMessage('Failed to update knowledge base');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-8">
      <h1 className="text-xl font-bold">Settings</h1>

      {message && (
        <div className="bg-green-50 text-green-700 px-4 py-2 rounded-lg text-sm">
          {message}
        </div>
      )}

      {/* System Prompt */}
      <section className="bg-white rounded-xl shadow-sm border p-6">
        <h2 className="font-semibold mb-3">System Prompt</h2>
        <textarea
          value={systemPrompt}
          onChange={(e) => setSystemPrompt(e.target.value)}
          className="w-full border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-pink-400"
          rows={16}
        />

        <div className="mt-4 flex items-center gap-4">
          <div>
            <label className="text-sm font-medium mr-2">Tone:</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
            >
              <option value="casual">Casual</option>
              <option value="friendly">Friendly</option>
              <option value="professional">Professional</option>
            </select>
          </div>
          <button
            onClick={handleSaveSettings}
            disabled={saving}
            className="bg-pink-500 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-pink-600 transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </section>

      {/* Knowledge Base */}
      <section className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Knowledge Base</h2>
          <span className="text-sm text-gray-500">
            {knowledgeCount} documents stored
          </span>
        </div>
        <p className="text-sm text-gray-500 mb-3">
          Paste business information, policies, FAQs, or any content you want the AI to know about.
          Content will be split into paragraphs and stored in the vector database.
        </p>
        <textarea
          value={knowledgeContent}
          onChange={(e) => setKnowledgeContent(e.target.value)}
          placeholder="Paste knowledge content here..."
          className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
          rows={8}
        />
        <div className="mt-3 flex gap-2">
          <button
            onClick={() => handleUploadKnowledge(false)}
            disabled={uploading || !knowledgeContent.trim()}
            className="bg-pink-500 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-pink-600 transition disabled:opacity-50"
          >
            {uploading ? 'Uploading...' : 'Add to Knowledge Base'}
          </button>
          <button
            onClick={() => handleUploadKnowledge(true)}
            disabled={uploading || !knowledgeContent.trim()}
            className="bg-orange-500 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-orange-600 transition disabled:opacity-50"
          >
            Replace All
          </button>
        </div>
      </section>
    </div>
  );
}
