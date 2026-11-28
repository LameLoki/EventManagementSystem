import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { createEvent, getEvent, updateEvent } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import { getErrorMessage, toDateTimeLocalValue } from '../utils/helpers';

export default function CreateEvent() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    date: '',
    location: '',
    capacity: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEditMode) return;
    let active = true;

    async function loadEvent() {
      setLoading(true);
      try {
        const res = await getEvent(id);
        if (!active) return;
        const ev = res.data;
        setFormData({
          title: ev.title || '',
          description: ev.description || '',
          date: toDateTimeLocalValue(ev.date),
          location: ev.location || '',
          capacity: ev.capacity !== undefined && ev.capacity !== null ? String(ev.capacity) : '',
        });
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, 'Failed to load event details.'));
          navigate('/events');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadEvent();
    return () => {
      active = false;
    };
  }, [id, isEditMode, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!formData.title.trim()) nextErrors.title = 'Title is required.';
    if (!formData.description.trim()) nextErrors.description = 'Description is required.';
    if (!formData.date) {
      nextErrors.date = 'Event date and time are required.';
    } else if (!isEditMode && new Date(formData.date) <= new Date()) {
      nextErrors.date = 'Event date must be in the future.';
    }
    if (!formData.location.trim()) nextErrors.location = 'Location is required.';

    const cap = Number(formData.capacity);
    if (!formData.capacity || Number.isNaN(cap) || cap < 1) {
      nextErrors.capacity = 'Capacity must be at least 1.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      date: new Date(formData.date).toISOString(),
      location: formData.location.trim(),
      capacity: Number(formData.capacity),
    };

    setSubmitting(true);
    try {
      if (isEditMode) {
        await updateEvent(id, payload);
        toast.success('Event updated successfully!');
      } else {
        await createEvent(payload);
        toast.success('Event created successfully!');
      }
      navigate('/events');
    } catch (error) {
      toast.error(
        getErrorMessage(error, isEditMode ? 'Failed to update event.' : 'Failed to create event.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading event..." />;
  }

  const inputClass = (field) =>
    `mt-1.5 block w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:outline-none focus:ring-2 ${
      errors[field]
        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
    }`;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-slate-200 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">
            {isEditMode ? 'Edit Event' : 'Create New Event'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isEditMode
              ? 'Update the details for this event below.'
              : 'Fill out the details below to schedule a new event.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-slate-700">
              Event Title
            </label>
            <input
              id="title"
              name="title"
              type="text"
              value={formData.title}
              onChange={handleChange}
              placeholder="Annual Tech Summit 2026"
              className={inputClass('title')}
            />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe the agenda, speakers, and what attendees can expect..."
              className={inputClass('description')}
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">{errors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="date" className="block text-sm font-medium text-slate-700">
                Date &amp; Time
              </label>
              <input
                id="date"
                name="date"
                type="datetime-local"
                value={formData.date}
                onChange={handleChange}
                className={inputClass('date')}
              />
              {errors.date && <p className="mt-1 text-xs text-red-600">{errors.date}</p>}
            </div>

            <div>
              <label htmlFor="capacity" className="block text-sm font-medium text-slate-700">
                Capacity
              </label>
              <input
                id="capacity"
                name="capacity"
                type="number"
                min="1"
                value={formData.capacity}
                onChange={handleChange}
                placeholder="100"
                className={inputClass('capacity')}
              />
              {errors.capacity && <p className="mt-1 text-xs text-red-600">{errors.capacity}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="location" className="block text-sm font-medium text-slate-700">
              Location
            </label>
            <input
              id="location"
              name="location"
              type="text"
              value={formData.location}
              onChange={handleChange}
              placeholder="Convention Center, Hall A"
              className={inputClass('location')}
            />
            {errors.location && <p className="mt-1 text-xs text-red-600">{errors.location}</p>}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? isEditMode
                  ? 'Saving...'
                  : 'Creating...'
                : isEditMode
                ? 'Save Changes'
                : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
