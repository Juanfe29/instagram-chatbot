import { useState, useEffect } from 'react';
import { getEvents, createEventApi, updateEventApi, deleteEventApi } from '../api/client';

interface EventItem {
  id: number;
  title: string;
  date: string;
  location: string;
  description: string;
}

export default function Events() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [editing, setEditing] = useState<Partial<EventItem> | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    setEvents(await getEvents());
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    if (!editing?.title || !editing?.date) return;
    if (editing.id) {
      await updateEventApi(editing.id, editing);
    } else {
      await createEventApi(editing);
    }
    setEditing(null);
    setShowForm(false);
    await load();
  };

  const handleDelete = async (id: number) => {
    await deleteEventApi(id);
    await load();
  };

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Events & Pop-ups</h1>
        <button
          onClick={() => {
            setEditing({ title: '', date: '', location: '', description: '' });
            setShowForm(true);
          }}
          className="bg-pink-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-pink-600 transition"
        >
          Add Event
        </button>
      </div>

      {/* Form */}
      {showForm && editing && (
        <div className="bg-white rounded-xl shadow-sm border p-4 mb-6">
          <div className="grid grid-cols-2 gap-3 mb-3">
            <input
              placeholder="Title"
              value={editing.title || ''}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
            <input
              type="date"
              value={editing.date || ''}
              onChange={(e) => setEditing({ ...editing, date: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
            <input
              placeholder="Location"
              value={editing.location || ''}
              onChange={(e) => setEditing({ ...editing, location: e.target.value })}
              className="col-span-2 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
            <textarea
              placeholder="Description"
              value={editing.description || ''}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="col-span-2 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400"
              rows={2}
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              className="bg-pink-500 text-white px-4 py-1.5 rounded-lg text-sm hover:bg-pink-600 transition"
            >
              Save
            </button>
            <button
              onClick={() => {
                setEditing(null);
                setShowForm(false);
              }}
              className="text-gray-500 px-4 py-1.5 rounded-lg text-sm hover:bg-gray-100 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      {events.length === 0 ? (
        <div className="text-center text-gray-400 py-12">No events scheduled</div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Title</th>
                <th className="text-left px-4 py-3 font-medium">Date</th>
                <th className="text-left px-4 py-3 font-medium">Location</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id} className="border-b last:border-b-0 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="font-medium">{event.title}</div>
                    {event.description && (
                      <div className="text-xs text-gray-400">{event.description}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {new Date(event.date + 'T00:00:00').toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{event.location}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => {
                        setEditing(event);
                        setShowForm(true);
                      }}
                      className="text-xs text-blue-600 hover:underline mr-3"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(event.id)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
