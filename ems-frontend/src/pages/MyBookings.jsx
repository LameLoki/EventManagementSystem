import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getMyBookings, cancelBooking } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { formatDateTime, getErrorMessage } from '../utils/helpers';

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await getMyBookings();
      const list = Array.isArray(response.data) ? response.data : response.data?.items || [];
      setBookings(list);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load your bookings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleConfirmCancel = async () => {
    if (!confirmTarget) return;
    setCancelling(true);
    try {
      await cancelBooking(confirmTarget.id);
      toast.success('Booking cancelled successfully.');
      setConfirmTarget(null);
      await fetchBookings();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to cancel booking.'));
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading your bookings..." />;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your event registrations and manage cancellations
          </p>
        </div>
        <Link
          to="/events"
          className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
        >
          Browse Events
        </Link>
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-2xl bg-white p-12 text-center shadow-md ring-1 ring-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">No bookings yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            You haven&apos;t booked any events yet. Explore upcoming events to reserve your seat.
          </p>
          <Link
            to="/events"
            className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-slate-200">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3.5 text-left font-semibold text-slate-600">
                    Event Title
                  </th>
                  <th className="px-6 py-3.5 text-left font-semibold text-slate-600">
                    Event Date
                  </th>
                  <th className="px-6 py-3.5 text-left font-semibold text-slate-600">
                    Booking Date
                  </th>
                  <th className="px-6 py-3.5 text-left font-semibold text-slate-600">Status</th>
                  <th className="px-6 py-3.5 text-right font-semibold text-slate-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {bookings.map((booking) => {
                  const statusLower = String(booking.status || '').toLowerCase();
                  const eventId = booking.eventId || booking.event?.id;
                  const eventTitle = booking.eventTitle || booking.event?.title || 'Event';
                  const eventDate = booking.eventDate || booking.event?.date;
                  const bookingDate = booking.bookingDate || booking.createdAt;

                  return (
                    <tr key={booking.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {eventId ? (
                          <Link
                            to={`/events/${eventId}`}
                            className="hover:text-indigo-600 transition-colors"
                          >
                            {eventTitle}
                          </Link>
                        ) : (
                          eventTitle
                        )}
                      </td>
                      <td className="px-6 py-4 text-slate-600">{formatDateTime(eventDate)}</td>
                      <td className="px-6 py-4 text-slate-600">{formatDateTime(bookingDate)}</td>
                      <td className="px-6 py-4">
                        <StatusBadge status={booking.status} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        {statusLower !== 'cancelled' ? (
                          <button
                            type="button"
                            onClick={() => setConfirmTarget(booking)}
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Cancelled</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {confirmTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Cancel Booking</h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to cancel your booking for{' '}
              <span className="font-semibold text-slate-900">
                {confirmTarget.eventTitle || confirmTarget.event?.title || 'this event'}
              </span>
              ?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setConfirmTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancel}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
