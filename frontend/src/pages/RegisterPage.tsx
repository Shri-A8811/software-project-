import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Sprout,
  Lock,
  Mail,
  User as UserIcon,
  Phone,
  MapPin,
  AlertCircle,
  ArrowRight,
  Factory,
  Wrench,
  CheckCircle2,
} from 'lucide-react';
import { INPUT_CLS, LABEL_CLS, BTN_PRIMARY } from '../components/ui';
import heroHarvestImg from '../assets/hero-farmers-harvest.jpg';

interface RegisterPageProps {
  onSuccess: () => void;
  onNavigateLogin: () => void;
  onNavigateHome: () => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({
  onSuccess,
  onNavigateLogin,
  onNavigateHome,
}) => {
  const { register } = useAuth();
  const [role, setRole] = useState<'farmer' | 'factory_manager' | 'maintenance'>('farmer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');

  // Farmer fields
  const [farmName, setFarmName] = useState('');
  const [location, setLocation] = useState('');
  const [farmSize, setFarmSize] = useState('12');
  const [primaryCrops, setPrimaryCrops] = useState('Sharbati Wheat, Soybeans, Maize, Tomatoes');

  // Manager/Tech fields
  const [department, setDepartment] = useState('Processing Operations');
  const [specialization, setSpecialization] = useState('Mechanical & Electro-Hydraulic');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const payload: any = {
      email,
      password,
      full_name: fullName,
      role,
      phone,
    };

    if (role === 'farmer') {
      payload.farm_name = farmName;
      payload.location = location;
      payload.farm_size_acres = parseFloat(farmSize) || 0;
      payload.primary_crops = primaryCrops;
    } else if (role === 'factory_manager') {
      payload.department = department;
    } else if (role === 'maintenance') {
      payload.specialization = specialization;
    }

    try {
      await register(payload);
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Registration failed. Please check inputs.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Sunlit Farmer Panel */}
      <div className="hidden lg:flex lg:col-span-4 bg-sunlit-field text-[var(--ink-primary)] p-10 flex-col justify-between border-r border-[#E6DFCE]">
        <div>
          <button type="button" onClick={onNavigateHome} className="inline-flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#14532D] border border-emerald-900/20 flex items-center justify-center shadow-xs">
              <Sprout className="w-5 h-5 text-emerald-100" aria-hidden="true" />
            </div>
            <span className="font-bold text-xl tracking-tight text-[#122119]">AgroFlow</span>
          </button>
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl overflow-hidden border border-[#E4DCC6] bg-[#FAF7EE] shadow-md">
            <img
              src={heroHarvestImg}
              alt="Indian farmers harvesting golden wheat and fresh crops at sunrise"
              className="w-full h-48 object-cover object-center animate-field-breath"
            />
          </div>

          <h1 className="text-3xl font-bold leading-tight text-[#122119]">
            Bring every{' '}
            <span className="font-editorial italic font-medium text-[var(--brand-primary)]">quintal</span> to
            processing fresh &amp; on time.
          </h1>
          <ul className="space-y-2.5 text-xs font-medium text-[var(--ink-secondary)]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Register your farm, district, and seasonal crops in a minute</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Book fixed drop-off slots before your tractor or tempo leaves</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Follow approval, unloading, and yield reports transparently</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-[var(--ink-secondary)]">AgroFlow · For Indian Farmers &amp; Mandi Partners</p>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-8 flex flex-col justify-center py-10 px-4 sm:px-8 lg:px-14">
        <div className="mx-auto w-full max-w-xl">
          <button type="button" onClick={onNavigateHome} className="lg:hidden inline-flex items-center gap-2 mb-5">
            <div className="w-9 h-9 rounded-xl bg-[#14532D] flex items-center justify-center">
              <Sprout className="w-5 h-5 text-emerald-100" aria-hidden="true" />
            </div>
            <span className="font-bold text-xl text-[var(--ink-primary)]">AgroFlow</span>
          </button>

          <h2 className="text-2xl font-bold text-[var(--ink-primary)] tracking-tight">Create an Account</h2>
          <p className="mt-1 text-sm text-[var(--ink-secondary)] mb-6">
            Register your farm or harvest partner account to get started.
          </p>

          <div className="bg-[var(--surface-paper)] p-6 sm:p-8 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
            {/* Role Selector Tabs with Lucide icons */}
            <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] mb-6">
              <button
                type="button"
                onClick={() => setRole('farmer')}
                className={`py-2.5 px-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  role === 'farmer'
                    ? 'bg-white text-emerald-900 shadow-xs border border-emerald-200'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Sprout className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Farmer</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('factory_manager')}
                className={`py-2.5 px-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  role === 'factory_manager'
                    ? 'bg-white text-amber-900 shadow-xs border border-amber-200'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Factory className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>Manager</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('maintenance')}
                className={`py-2.5 px-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  role === 'maintenance'
                    ? 'bg-white text-blue-900 shadow-xs border border-blue-200'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Wrench className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <span>Technician</span>
              </button>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLS}>Full Name</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-3" aria-hidden="true" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Rajesh Patil"
                      className={`${INPUT_CLS} pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>Phone Number</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-3" aria-hidden="true" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className={`${INPUT_CLS} pl-10`}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLS}>Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-3" aria-hidden="true" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="email@agroflow.io"
                      className={`${INPUT_CLS} pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>Password (min. 6 chars)</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-3" aria-hidden="true" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`${INPUT_CLS} pl-10`}
                    />
                  </div>
                </div>
              </div>

              {role === 'farmer' && (
                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={LABEL_CLS}>Farm Name</label>
                      <input
                        type="text"
                        required
                        value={farmName}
                        onChange={(e) => setFarmName(e.target.value)}
                        placeholder="e.g. Sunny Ridge Farm"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Farm Size (Acres)</label>
                      <input
                        type="number"
                        value={farmSize}
                        onChange={(e) => setFarmSize(e.target.value)}
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={LABEL_CLS}>Farm Location / District</label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-3" aria-hidden="true" />
                      <input
                        type="text"
                        required
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Baramati, Pune District, Maharashtra"
                        className={`${INPUT_CLS} pl-10`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={LABEL_CLS}>Primary Crops Produced</label>
                    <input
                      type="text"
                      value={primaryCrops}
                      onChange={(e) => setPrimaryCrops(e.target.value)}
                      placeholder="e.g. Sharbati Wheat, Maize, Apples, Tomatoes"
                      className={INPUT_CLS}
                    />
                  </div>
                </div>
              )}

              {role === 'factory_manager' && (
                <div className="pt-3 border-t border-[var(--border-subtle)]">
                  <label className={LABEL_CLS}>Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Processing Scheduling & Operations"
                    className={INPUT_CLS}
                  />
                </div>
              )}

              {role === 'maintenance' && (
                <div className="pt-3 border-t border-[var(--border-subtle)]">
                  <label className={LABEL_CLS}>Technical Specialization</label>
                  <input
                    type="text"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="e.g. Milling Turbines, Cold Press Hydraulics, Boilers"
                    className={INPUT_CLS}
                  />
                </div>
              )}

              <button type="submit" disabled={loading} className={`${BTN_PRIMARY} w-full py-3 mt-2`}>
                <span>{loading ? 'Creating Profile...' : 'Complete Registration'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={onNavigateLogin}
                className="text-xs text-[var(--brand-primary)] hover:underline font-semibold"
              >
                Already registered? Sign In
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
