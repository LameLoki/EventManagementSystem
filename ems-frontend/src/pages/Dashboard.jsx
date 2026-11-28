import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { getDashboard, getPopularEvents, getEvents, getMyBookings } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { formatDateTime, getErrorMessage } from '../utils/helpers';

function StatCard({ title, value, borderColor, accentText }) {
  return (
    <div
      className={`rounded-xl bg-white p-6 shadow-md ring-1 ring-slate-200 border-l-4 ${borderColor}`}
    >
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <p className={`mt-2 text-3xl font-bold ${accentText}`}>{value ?? 0}</p>
    </div>
  );
}

export default function Dashboard() {
  const { user, role } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({});
  const [popularEvents, setPopularEvents] = useState([]);
  const [myEvents, setMyEvents] = useState([]);
  const [myBookings, setMyBookings] = useState([]);

  useEffect(() => {
    let active = true;

    async function fetchDashboardData() {
      setLoading(true);
      try {
        if (role === 'SuperAdmin' || role === 'EventOrganiser') {
          const requests = [getDashboard(), getPopularEvents()];
          if (role === 'EventOrganiser') {
            requests.push(getEvents());
          }
          const [dashRes, popularRes, eventsRes] = await Promise.all(requests);

          if (!active) return;
          setStats(dashRes.data || {});

          const rawPopular = Array.isArray(popularRes.data)
            ? popularRes.data
            : popularRes.data?.items || [];
          setPopularEvents(
            rawPopular.map((item) => ({
              name: item.title || item.eventTitle || item.name || 'Event',
              bookings:
                item.bookingsCount ?? item.totalBookings ?? item.bookingCount ?? item.bookedCount ?? 0,
              capacity: item.capacity ?? 0,
            }))
          );

          if (eventsRes) {
            const allEvents = Array.isArray(eventsRes.data)
              ? eventsRes.data
              : eventsRes.data?.items || [];
            const owned = allEvents.filter((ev) => {
              const ownerId = ev.organiserId || ev.organizerId || ev.createdById || ev.userId;
              return !ownerId || String(ownerId) === String(user?.userId);
            });
            setMyEvents(owned);
          }
        } else {
          const bookingsRes = await getMyBookings();
          if (!active) return;
          const list = Array.isArray(bookingsRes.data)
            ? bookingsRes.data
            : bookingsRes.data?.items || [];
          setMyBookings(list);
        }
      } catch (error) {
        if (active) {
          toast.error(getErrorMessage(error, 'Failed to load dashboard data.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchDashboardData();
    return () => {
      active = false;
    };
  }, [role, user?.userId]);

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading dashboard..." />;
  }

  const totalEvents = stats.totalEvents ?? stats.TotalEvents ?? 0;
  const totalBookings = stats.totalBookings ?? stats.TotalBookings ?? 0;
  const totalUsers = stats.totalUsers ?? stats.TotalUsers ?? 0;
  const upcomingEvents = stats.upcomingEvents ?? stats.UpcomingEvents ?? 0;

  const upcomingBookings = myBookings.filter((booking) => {
    const status = String(booking.status || '').toLowerCase();
    const eventDate = booking.eventDate || booking.date || booking.event?.date;
    return status !== 'cancelled' && (!eventDate || new Date(eventDate) >= new Date());
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Welcome back, {user?.fullName || 'User'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {role === 'SuperAdmin' && 'System-wide overview of events, bookings, and users.'}
            {role === 'EventOrganiser' && 'Track your events performance and attendee bookings.'}
            {role === 'Participant' && 'View your upcoming event registrations and discover more.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {role === 'Participant' && (
            <Link
              to="/events"
              className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
            >
              Browse Events
            </Link>
          )}
          {(role === 'EventOrganiser' || role === 'SuperAdmin') && (
            <Link
              to="/events/create"
              className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
            >
              + Create Event
            </Link>
          )}
        </div>
      </div>

      {role === 'SuperAdmin' && (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Events"
              value={totalEvents}
              borderColor="border-indigo-500"
              accentText="text-indigo-600"
            />
            <StatCard
              title="Total Bookings"
              value={totalBookings}
              borderColor="border-emerald-500"
              accentText="text-emerald-600"
            />
            <StatCard
              title="Total Users"
              value={totalUsers}
              borderColor="border-blue-500"
              accentText="text-blue-600"
            />
            <StatCard
              title="Upcoming Events"
              value={upcomingEvents}
              borderColor="border-amber-500"
              accentText="text-amber-600"
            />
          </div>

          <div className="mt-8 rounded-2xl bg-white p-6 shadow-md ring-1 ring-slate-200">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Popular Events</h2>
                <p className="text-sm text-slate-500">Top events ranked by total bookings</p>
              </div>
              <Link
                to="/admin"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
              >
                Manage Users &rarr;
              </Link>
            </div>

            {popularEvents.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No event booking statistics available yet.
              </div>
            ) : (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={popularEvents} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#475569', fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '0.75rem',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="bookings" name="Bookings" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="capacity" name="Capacity" fill="#93c5fd" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </>
      )}

      {role === 'EventOrganiser' && (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <StatCard
              title="Total Events"
              value={totalEvents || myEvents.length}
              borderColor="border-indigo-500"
              accentText="text-indigo-600"
            />
            <StatCard
              title="Total Bookings"
              value={totalBookings}
              borderColor="border-emerald-500"
              accentText="text-emerald-600"
            />
            <StatCard
              title="Upcoming Events"
              value={upcomingEvents}
              borderColor="border-blue-500"
              accentText="text-blue-600"
            />
          </div>

          <div className="mt-8 rounded-2xl bg-white p-6 shadow-md ring-1 ring-slate-200">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">My Events</h2>
              <Link
                to="/events"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
              >
                View All Events &rarr;
              </Link>
            </div>

            {myEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center">
                <p className="text-sm text-slate-500">You haven&apos;t created any events yet.</p>
                <Link
                  to="/events/create"
                  className="mt-3 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Create Your First Event
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold text-slate-600">Title</th>
                      <th className="px-4 py-3 text-left font-semibold text-slate-600">Date</th>
                      <th className="px-4 py-3 text-left font-semibold text-slate-600">Bookings</th>
                      <th className="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                      <th className="px-4 py-3 text-right font-semibold text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {myEvents.map((ev) => {
                      const bookedCount =
                        ev.bookedCount ??
                        ev.bookingsCount ??
                        (typeof ev.availableSeats === 'number'
                          ? Math.max(0, (ev.capacity || 0) - ev.availableSeats)
                          : 0);
                      return (
                        <tr key={ev.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            <Link to={`/events/${ev.id}`} className="hover:text-indigo-600">
                              {ev.title}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{formatDateTime(ev.date)}</td>
                          <td className="px-4 py-3 text-slate-700">
                            {bookedCount} / {ev.capacity}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={ev.status} />
                          </td>
                          <td className="px-4 py-3 text-right space-x-3">
                            <Link
                              to={`/events/${ev.id}`}
                              className="font-medium text-indigo-600 hover:text-indigo-500"
                            >
                              Details
                            </Link>
                            <Link
                              to={`/events/edit/${ev.id}`}
                              className="font-medium text-slate-600 hover:text-slate-900"
                            >
                              Edit
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {role === 'Participant' && (
        <div className="rounded-2xl bg-white p-6 shadow-md ring-1 ring-slate-200">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Upcoming Bookings</h2>
              <p className="text-sm text-slate-500">
                You have {upcomingBookings.length} upcoming booking
                {upcomingBookings.length === 1 ? '' : 's'}
              </p>
            </div>
            <Link
              to="/my-bookings"
              className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              View All Bookings &rarr;
            </Link>
          </div>

          {upcomingBookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center">
              <p className="text-sm text-slate-500">No upcoming bookings found.</p>
              <Link
                to="/events"
                className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
              >
                Browse Events
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {upcomingBookings.map((booking) => (
                <div
                  key={booking.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 p-5 hover:border-indigo-300 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-slate-900">
                        {booking.eventTitle || booking.event?.title || 'Event'}
                      </h3>
                      <StatusBadge status={booking.status} />
                    </div>
                    <p className="mt-2 text-sm text-slate-600">
                      Date: {formatDateTime(booking.eventDate || booking.event?.date)}
                    </p>
                    {(booking.eventLocation || booking.event?.location) && (
                      <p className="mt-1 text-sm text-slate-500">
                        Location: {booking.eventLocation || booking.event?.location}
                      </p>
                    )}
                  </div>
                  {(booking.eventId || booking.event?.id) && (
                    <Link
                      to={`/events/${booking.eventId || booking.event?.id}`}
                      className="mt-4 inline-flex text-sm font-medium text-indigo-600 hover:text-indigo-500"
                    >
                      View Event &rarr;
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
