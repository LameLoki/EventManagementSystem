import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  getEvent,
  getEventBookings,
  createBooking,
  publishEvent,
  cancelEvent,
  deleteEvent,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { formatDateTime, getAvailableSeats, getErrorMessage } from '../utils/helpers';

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role, user } = useAuth();

  const [event, setEvent] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const canManageRoles = role === 'SuperAdmin' || role === 'EventOrganiser';

  const fetchDetails = useCallback(async () => {
    setLoading(true);
    try {
      const eventRes = await getEvent(id);
      const evData = eventRes.data;
      setEvent(evData);

      const ownerId =
        evData?.organiserId || evData?.organizerId || evData?.createdById || evData?.userId;
      const canViewBookings =
        role === 'SuperAdmin' ||
        (role === 'EventOrganiser' && (!ownerId || String(ownerId) === String(user?.userId)));

      if (isAuthenticated && canViewBookings) {
        try {
          const bookingsRes = await getEventBookings(id);
          const list = Array.isArray(bookingsRes.data)
            ? bookingsRes.data
            : bookingsRes.data?.items || [];
          setParticipants(list);
        } catch {
          setParticipants([]);
        }
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load event details.'));
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated, role, user?.userId]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleBook = async () => {
    setActionLoading(true);
    try {
      await createBooking({ eventId: Number(id) || id });
      toast.success('Booking confirmed!');
      await fetchDetails();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to book event.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handlePublish = async () => {
    setActionLoading(true);
    try {
      await publishEvent(id);
      toast.success('Event published!');
      await fetchDetails();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to publish event.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelEvent = async () => {
    setActionLoading(true);
    try {
      await cancelEvent(id);
      toast.success('Event cancelled.');
      await fetchDetails();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to cancel event.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!window.confirm('Are you sure you want to delete this event?')) return;
    setActionLoading(true);
    try {
      await deleteEvent(id);
      toast.success('Event deleted.');
      navigate('/events');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete event.'));
      setActionLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading event details..." />;
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Event not found</h1>
        <Link
          to="/events"
          className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Back to Events
        </Link>
      </div>
    );
  }

  const availableSeats = getAvailableSeats(event);
  const statusLower = String(event.status || '').toLowerCase();
  const ownerId = event.organiserId || event.organizerId || event.createdById || event.userId;
  const isOwnerOrAdmin =
    role === 'SuperAdmin' ||
    (role === 'EventOrganiser' && (!ownerId || String(ownerId) === String(user?.userId)));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-6 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors cursor-pointer"
      >
        &larr; Back
      </button>

      <div className="overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-slate-200">
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-8 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <StatusBadge status={event.status} />
            {event.organiserName && (
              <span className="text-sm text-indigo-100">
                Organised by <strong>{event.organiserName}</strong>
              </span>
            )}
          </div>
          <h1 className="mt-4 text-2xl font-bold sm:text-4xl">{event.title}</h1>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-indigo-100">
            <span>Date: {formatDateTime(event.date)}</span>
            <span>Location: {event.location || 'TBA'}</span>
            <span>
              Available Seats: {availableSeats} / {event.capacity}
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">About This Event</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-600">
            {event.description || 'No description provided for this event.'}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
            {isAuthenticated && role === 'Participant' && (
              <button
                type="button"
                disabled={actionLoading || statusLower !== 'published' || availableSeats <= 0}
                onClick={handleBook}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
              >
                {actionLoading
                  ? 'Booking...'
                  : availableSeats <= 0
                  ? 'Sold Out'
                  : statusLower !== 'published'
                  ? 'Unavailable for Booking'
                  : 'Book Now'}
              </button>
            )}

            {!isAuthenticated && statusLower === 'published' && availableSeats > 0 && (
              <Link
                to="/login"
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
              >
                Sign in to Book
              </Link>
            )}

            {isOwnerOrAdmin && (
              <>
                <Link
                  to={`/events/edit/${event.id}`}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Edit Event
                </Link>
                {statusLower === 'draft' && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handlePublish}
                    className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    Publish Event
                  </button>
                )}
                {statusLower !== 'cancelled' && statusLower !== 'completed' && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleCancelEvent}
                    className="rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    Cancel Event
                  </button>
                )}
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleDeleteEvent}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  Delete Event
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {canManageRoles && isOwnerOrAdmin && (
        <div className="mt-8 rounded-2xl bg-white p-6 shadow-md ring-1 ring-slate-200 sm:p-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Registered Participants ({participants.length})
            </h2>
          </div>

          {participants.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No participants have booked this event yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-slate-600">Participant</th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-600">Email</th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-600">
                      Booking Date
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {participants.map((booking) => (
                    <tr key={booking.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {booking.userName ||
                          booking.participantName ||
                          booking.fullName ||
                          booking.user?.fullName ||
                          'Participant'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {booking.userEmail || booking.email || booking.user?.email || 'N/A'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDateTime(booking.bookingDate || booking.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={booking.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
