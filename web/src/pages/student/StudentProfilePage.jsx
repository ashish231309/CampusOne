import { useEffect, useState } from 'react';
import { KeyRound, Save, UserCircle } from 'lucide-react';

import { ChangePasswordModal } from '../../components/auth/ChangePasswordModal.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Field, Input } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/layout/PageHeader.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { useToast } from '../../context/toastContext.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { academicService } from '../../services/academicService.js';

export default function StudentProfilePage() {
  useDocumentTitle('My Profile — CampusOne');
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [contact, setContact] = useState({
    phone: '',
    guardian_name: '',
    guardian_phone: '',
    address: '',
  });

  useEffect(() => {
    academicService
      .getSelfStudent()
      .then((s) => {
        setStudent(s);
        setContact({
          phone: s?.contact_info?.phone ?? '',
          guardian_name: s?.contact_info?.guardian_name ?? '',
          guardian_phone: s?.contact_info?.guardian_phone ?? '',
          address: s?.contact_info?.address ?? '',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await academicService.updateSelfStudent({ contact_info: contact });
      setStudent(updated);
      toast.success('Contact details updated.');
    } catch (err) {
      toast.error(err?.message || 'Unable to update contact details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Student Portal"
        title="Student Profile"
        description="Inspect your verified academic enrollment and keep guardian & contact information updated."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setPasswordOpen(true)}>
            <KeyRound className="mr-1.5 h-3.5 w-3.5" />
            Change password
          </Button>
        }
      />

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : !student ? (
        <Card className="p-8 text-center text-stone-500">Student profile not found.</Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
                <UserCircle className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-stone-900">{student.name}</h2>
                <p className="text-[12.5px] text-stone-500">{student.user?.email}</p>
              </div>
            </div>

            <dl className="mt-5 space-y-2.5 text-[13px]">
              <div className="flex justify-between border-b border-stone-100 pb-2">
                <dt className="text-stone-500">Roll number</dt>
                <dd className="font-mono font-semibold text-stone-900">{student.roll_no}</dd>
              </div>
              <div className="flex justify-between border-b border-stone-100 pb-2">
                <dt className="text-stone-500">Class / Cohort</dt>
                <dd className="font-medium text-stone-900">
                  {student.class_section?.name || `${student.course} · Year ${student.year} · Sec ${student.section}`}
                </dd>
              </div>
              <div className="flex justify-between border-b border-stone-100 pb-2">
                <dt className="text-stone-500">Department</dt>
                <dd className="font-medium text-stone-900">{student.department}</dd>
              </div>
              <div className="flex justify-between border-b border-stone-100 pb-2">
                <dt className="text-stone-500">Biometric template</dt>
                <dd className="font-mono text-stone-700">
                  {student.fingerprint_template_ref || 'Not enrolled'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-500">Account status</dt>
                <dd>
                  <Badge variant={student.user?.status === 'active' ? 'success' : 'danger'}>
                    {student.user?.status || 'active'}
                  </Badge>
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-6 lg:col-span-7">
            <h2 className="mb-1 text-[15px] font-semibold text-stone-900">
              Editable contact details
            </h2>
            <p className="mb-4 text-[12.5px] text-stone-500">
              Academic fields (Roll No, Class, Department) are locked and managed by the Registrar.
            </p>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Student phone">
                  <Input
                    value={contact.phone}
                    onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))}
                  />
                </Field>
                <Field label="Guardian name">
                  <Input
                    value={contact.guardian_name}
                    onChange={(e) => setContact((c) => ({ ...c, guardian_name: e.target.value }))}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Guardian phone">
                  <Input
                    value={contact.guardian_phone}
                    onChange={(e) => setContact((c) => ({ ...c, guardian_phone: e.target.value }))}
                  />
                </Field>
                <Field label="Residential address">
                  <Input
                    value={contact.address}
                    onChange={(e) => setContact((c) => ({ ...c, address: e.target.value }))}
                  />
                </Field>
              </div>
              <div className="flex justify-end pt-2">
                <Button type="submit" isLoading={saving}>
                  <Save className="mr-1.5 h-4 w-4" />
                  Save contact info
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
