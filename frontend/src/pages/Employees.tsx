import { useState } from 'react'
import {
  SectionHeader,
  KpiCard,
  Button,
  Card,
  Input,
  Icons,
} from '@/components/ui'
import { useEmployees, useSaveEmployee, useDeleteEmployee } from '@/lib/api'

type RoleOption = { label: string; value: string }

const ROLE_OPTIONS: RoleOption[] = [
  { label: 'Administrator', value: 'administrator' },
  { label: 'Manager', value: 'manager' },
  { label: 'Employee', value: 'employee' },
  { label: 'Read-only', value: 'readonly' },
]

export default function Employees() {
  const { data, isPending } = useEmployees()
  const saveEmployee = useSaveEmployee()
  const deleteEmployee = useDeleteEmployee()

  const employees = data?.employees ?? []
  const [newEmployee, setNewEmployee] = useState<{ full_name: string; username: string; password: string; role: string }>({
    full_name: '', username: '', password: '', role: 'employee',
  })
  const [editingId, setEditingId] = useState<number | null>(null)

  const handleSave = async () => {
    try {
      await saveEmployee.mutateAsync({ id: editingId, ...newEmployee })
      setNewEmployee({ full_name: '', username: '', password: '', role: 'employee' })
      setEditingId(null)
    } catch (err) {
      // errors surfaced by backend
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this employee?')) return
    try {
      await deleteEmployee.mutateAsync(id)
    } catch {
      // error
    }
  }

  const employee = editingId ? employees.find((e) => e.id === editingId) : null

  if (isPending && !data) {
    return (
      <div className="p-8 text-center text-ink-dim">
        <h2 className="text-xl font-medium mb-4">Employees</h2>
        <p>Loading employees…</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Employees"
        description="Manage dashboard employees. Administrator account is preserved by the backend."
        actions={
          <Button variant="accent" onClick={() => setEditingId(null)} disabled={saveEmployee.isPending}>
            {saveEmployee.isPending ? 'Saving…' : 'Add Employee'}
          </Button>
        }
      />

      {/* Add / Edit Employee Form */}
      <Card className="p-5">
        <h3 className="text-sm font-medium text-ink-soft uppercase tracking-wider mb-3">
          {editingId ? 'Edit Employee' : 'Add Employee'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="text-[10px] text-ink-soft uppercase tracking-wider block mb-1">Full Name</label>
            <Input
              value={newEmployee.full_name}
              onChange={(e) => setNewEmployee({ ...newEmployee, full_name: e.target.value })}
              placeholder="John Doe"
            />
          </div>
          <div>
            <label className="text-[10px] text-ink-soft uppercase tracking-wider block mb-1">Username</label>
            <Input
              value={newEmployee.username}
              onChange={(e) => setNewEmployee({ ...newEmployee, username: e.target.value })}
              placeholder="jdoe"
            />
          </div>
          <div>
            <label className="text-[10px] text-ink-soft uppercase tracking-wider block mb-1">Password</label>
            <Input
              type="password"
              value={newEmployee.password}
              onChange={(e) => setNewEmployee({ ...newEmployee, password: e.target.value })}
              placeholder="••••••••"
            />
          </div>
          <div>
            <label className="text-[10px] text-ink-soft uppercase tracking-wider block mb-1">Role</label>
            <select
              value={newEmployee.role}
              onChange={(e) => setNewEmployee({ ...newEmployee, role: e.target.value })}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <Button variant="outline" onClick={handleSave} disabled={saveEmployee.isPending}>
            {editingId ? 'Update' : 'Save Employee'}
          </Button>
          {editingId && (
            <Button variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
          )}
        </div>
      </Card>

      {/* Employee Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">ID</th>
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">Full Name</th>
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">Username</th>
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">Role</th>
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider left">Status</th>
                <th className="p-3 text-[10px] font-semibold text-ink-soft uppercase tracking-wider right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id} className="border-b border-border/50 hover:bg-surface/30">
                  <td className="p-3 font-medium text-ink">{emp.id}</td>
                  <td className="p-3 text-ink">{emp.full_name}</td>
                  <td className="p-3 text-ink-soft">{emp.username}</td>
                  <td className="p-3">
                    <span className={`
                      inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium
                      ${emp.role === 'administrator' ? 'bg-accent/20 text-accent border border-accent/30'
                        : emp.role === 'manager' ? 'bg-surface-2 text-ink-soft border border-surface-3'
                        : 'bg-surface-2 text-ink-soft border border-surface-3'}
                    `}>
                      {emp.role}
                    </span>
                  </td>
                  <td className="p-3">
                    {emp.is_active ? (
                      <span className="px-2 py-0.5 rounded bg-ok/20 text-ok text-[10px] font-medium">active</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-err/20 text-err text-[10px] font-medium">inactive</span>
                    )}
                  </td>
                  <td className="p-3 flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setNewEmployee({
                          full_name: emp.full_name,
                          username: emp.username,
                          password: '',
                          role: emp.role,
                        })
                        setEditingId(emp.id)
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(emp.id)}
                      className="text-err"
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
              {employees.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-ink-dim">No employees found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-4">
        <KpiCard title="Total Employees" value={employees.length} icon={<Icons.Users className="text-accent-soft" />} />
        <KpiCard title="Active" value={employees.filter((e) => e.is_active).length} icon={<Icons.ClipboardList className="text-accent-soft" />} />
        <KpiCard title="Inactive" value={employees.filter((e) => !e.is_active).length} icon={<Icons.AlertCircle className="text-accent-soft" />} />
        <KpiCard title="Administrators" value={employees.filter((e) => e.role === 'administrator').length} icon={<Icons.Badge className="text-accent-soft" />} />
      </div>
    </div>
  )
}
