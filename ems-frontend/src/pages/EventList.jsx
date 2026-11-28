import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getEvents, createBooking } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { formatDateTime, getAvailableSeats, getErrorMessage } from '../utils/helpers';

export default function EventList() {
  const { isAuthenticated, role, user } = useAuth();
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [bookingId, setBookingId] = useState(null);

  const fetchEvents = useCallback(async (query = '') => {
    setLoading(true);
    try {
      const response = await getEvents(query);
      const list = Array.isArray(response.data) ? response.data : response.data?.items || [];
      setEvents(list);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEvents(search);
  };

  const handleClearSearch = () => {
    setSearch('');
    fetchEvents('');
  };

  const handleBookNow = async (eventId) => {
    setBookingId(eventId);
    try {
      await createBooking({ eventId });
      toast.success('Event booked successfully!');
      await fetchEvents(search);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not complete booking.'));
    } finally {
      setBookingId(null);
    }
  };

  const isOwner = (ev) => {
    const ownerId = ev.organiserId || ev.organizerId || ev.createdById || ev.userId;
    return role === 'EventOrganiser' && ownerId && String(ownerId) === String(user?.userId);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Explore Events</h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse upcoming conferences, workshops, and community meetups
          </p>
        </div>

        {(role === 'EventOrganiser' || role === 'SuperAdmin') && (
          <Link
            to="/events/create"
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            + Create Event
          </Link>
        )}
      </div>

      <form onSubmit={handleSearchSubmit} className="mb-8 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events by title, location, or keyword..."
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            Search
          </button>
          {search && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <LoadingSpinner message="Loading events..." />
      ) : events.length === 0 ? (
        <div className="rounded-2xl bg-white p-12 text-center shadow-md ring-1 ring-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">No events found</h2>
          <p className="mt-1 text-sm text-slate-500">
            {search
              ? 'Try adjusting your search keywords or clear the filter.'
              : 'There are currently no events available.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const availableSeats = getAvailableSeats(ev);
            const isPublished = String(ev.status || '').toLowerCase() === 'published';
            const canBook =
              isAuthenticated && role === 'Participant' && isPublished && availableSeats > 0;
            const canEdit = role === 'SuperAdmin' || isOwner(ev);

            return (
              <div
                key={ev.id}
                className="flex flex-col justify-between rounded-2xl bg-white p-6 shadow-md ring-1 ring-slate-200 hover:shadow-lg transition-shadow"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      to={`/events/${ev.id}`}
                      className="text-lg font-bold text-slate-900 hover:text-indigo-600 transition-colors line-clamp-2"
                    >
                      {ev.title}
                    </Link>
                    <StatusBadge status={ev.status} />
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-slate-600">
                    <p className="flex items-center gap-2">
                      <span className="font-medium text-slate-700">Date:</span>
                      <span>{formatDateTime(ev.date)}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <span className="font-medium text-slate-700">Location:</span>
                      <span className="truncate">{ev.location || 'TBA'}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <span className="font-medium text-slate-700">Seats:</span>
                      <span>
                        <strong className="text-indigo-600">{availableSeats}</strong> / {ev.capacity}{' '}
                        available
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <Link
                    to={`/events/${ev.id}`}
                    className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    View Details
                  </Link>

                  {canBook && (
                    <button
                      type="button"
                      disabled={bookingId === ev.id}
                      onClick={() => handleBookNow(ev.id)}
                      className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {bookingId === ev.id ? 'Booking...' : 'Book Now'}
                    </button>
                  )}

                  {canEdit && (
                    <Link
                      to={`/events/edit/${ev.id}`}
                      className="rounded-lg bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                    >
                      Edit
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
