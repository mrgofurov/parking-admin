import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Branch } from '../types';
import api from '../api/client';
import { useAuth } from './AuthContext';

interface BranchContextType {
  branches: Branch[];
  currentBranch: Branch | null;
  selectBranch: (branch: Branch | null) => void;
  loading: boolean;
  refreshBranches: () => Promise<void>;
}

const BranchContext = createContext<BranchContextType | undefined>(undefined);

export const BranchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [currentBranch, setCurrentBranch] = useState<Branch | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshBranches = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const res = await api.get('/branches');
      if (res.data.success) {
        const data: Branch[] = res.data.data || [];
        setBranches(data);

        // Operator bo'lsa, uning fililiga avtomatik o'tish
        if (user?.role === 'OPERATOR' && user.branch_id) {
          const opBranch = data.find((b) => b.id === user.branch_id);
          if (opBranch) {
            setCurrentBranch(opBranch);
            return;
          }
        }

        // Saqlangan filialdan tiklash
        const savedId = localStorage.getItem('parking_branch_id');
        if (savedId) {
          const saved = data.find((b) => b.id === savedId);
          if (saved) {
            setCurrentBranch(saved);
            return;
          }
        }

        // Default: birinchi filial (Admin uchun)
        if (data.length > 0 && !currentBranch) {
          setCurrentBranch(data[0]);
          localStorage.setItem('parking_branch_id', data[0].id);
        }
      }
    } catch (err) {
      console.error('[BranchContext] Failed to fetch branches', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    refreshBranches();
  }, [refreshBranches]);

  const selectBranch = (branch: Branch | null) => {
    setCurrentBranch(branch);
    if (branch) {
      localStorage.setItem('parking_branch_id', branch.id);
    } else {
      localStorage.removeItem('parking_branch_id');
    }
  };

  return (
    <BranchContext.Provider
      value={{
        branches,
        currentBranch,
        selectBranch,
        loading,
        refreshBranches,
      }}
    >
      {children}
    </BranchContext.Provider>
  );
};

export const useBranch = () => {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error('useBranch must be used within BranchProvider');
  return ctx;
};
