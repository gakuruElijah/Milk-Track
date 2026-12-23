import { Link, useNavigate, useParams } from 'react-router-dom';
import { ClientForm } from '../components/ClientForm';
import { useClient } from '../hooks/useClients';
import { Icon } from '../components/Icon';

export function ClientFormPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const clientId = id ? Number(id) : null;

  const { data: client, isLoading, isError } = useClient(clientId);

  const backTo = isEditing && clientId ? `/clients/${clientId}` : '/clients';

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-gutter-lg">
      <div className="flex items-center gap-gutter-sm">
        <Link
          to={backTo}
          aria-label="Back"
          className="w-11 h-11 rounded-full text-light-on-surface hover:bg-light-surface-container-low inline-flex items-center justify-center"
        >
          <Icon name="arrow_back" className="text-[24px]" />
        </Link>
        <h2 className="font-headline text-headline-md text-light-on-surface">
          {isEditing ? 'Edit client' : 'Add client'}
        </h2>
      </div>

      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl">
        {isEditing && isLoading ? (
          <div className="flex flex-col gap-gutter-md animate-pulse">
            <div className="h-12 bg-light-surface-container rounded-md" />
            <div className="h-12 bg-light-surface-container rounded-md" />
            <div className="h-12 bg-light-surface-container rounded-md" />
            <div className="h-12 bg-light-surface-container rounded-md" />
          </div>
        ) : isEditing && (isError || !client) ? (
          <div className="py-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <Icon name="error" className="text-[32px] text-light-error" />
            <p className="font-body text-body-lg text-light-on-surface">
              Could not load this client.
            </p>
            <Link
              to="/clients"
              className="min-h-11 px-4 py-2 rounded-md bg-light-primary text-light-on-primary font-label text-label-md inline-flex items-center"
            >
              Back to clients
            </Link>
          </div>
        ) : (
          <ClientForm
            initialClient={isEditing ? client : null}
            onCancel={() => navigate(backTo)}
            onSuccess={(saved) => navigate(`/clients/${saved.id}`, { replace: true })}
          />
        )}
      </section>
    </div>
  );
}
