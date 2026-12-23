import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, Container, TextField, Button, Card, CardContent, Grid, Switch, FormControlLabel, Select, InputLabel, FormControl, MenuItem, Alert, Stack, IconButton, Divider, Chip, CircularProgress } from '@mui/material';
import { Add, Delete, ArrowBack, Save } from '@mui/icons-material';
import apiClient from '@/api/client';
import {
  getWorkshopById,
  addWorkshopHighlight, updateWorkshopHighlight, deleteWorkshopHighlight,
  addWorkshopItinerary, updateWorkshopItinerary, deleteWorkshopItinerary,
  addWorkshopFeeItem, updateWorkshopFeeItem, deleteWorkshopFeeItem,
} from '@/api/workshops';
import ImageUploader from '@/components/ui/ImageUploader';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import type { WorkshopStatus } from '@/types/api';
import { getFriendlyErrorMessage } from '@/utils/error';
import { useUnsavedChanges } from '@/contexts/UnsavedChangesContext';
import { z } from 'zod';
import { zodFieldErrors, summarizeFieldErrors, type FieldErrors } from '@/utils/formValidation';

const workshopSchema = z.object({
  title: z.string().trim().min(1, '请输入活动标题'),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '请输入小写英文 URL 标识'),
  content: z.string(),
  location: z.string().trim().min(1, '请输入活动地点'),
  capacity: z.number().int('名额必须是整数').min(0, '名额不能小于 0'),
  enrolledCount: z.number().int('已报名人数必须是整数').min(0, '已报名人数不能小于 0'),
  startDate: z.string(),
  endDate: z.string(),
}).superRefine((value, ctx) => {
  if (value.capacity > 0 && value.enrolledCount > value.capacity) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['enrolledCount'], message: '已报名人数不能超过活动名额' });
  }
  if (value.startDate && value.endDate && value.endDate < value.startDate) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: '结束日期不能早于开始日期' });
  }
});

const statusMap: Record<WorkshopStatus, string> = {
  draft: '草稿',
  published: '已发布',
  registration_open: '报名中',
  full: '已满员',
  closed: '已结束',
};

interface HighlightItem { id?: string; title: string; content: string; sortOrder: number; }
interface ItineraryItem { id?: string; dayIndex: number; title: string; content: string; sortOrder: number; }
interface FeeItem { id?: string; type: string; content: string; sortOrder: number; }

interface WorkshopData {
  title: string;
  slug: string;
  subtitle: string;
  summary: string;
  content: string;
  coverImage: string;
  priceText: string;
  location: string;
  level: string;
  durationText: string;
  status: WorkshopStatus;
  capacity: number;
  enrolledCount: number;
  isFeatured: boolean;
  isPublished: boolean;
  sortOrder: number;
  startDate: string;
  endDate: string;
  highlights: HighlightItem[];
  itinerary: ItineraryItem[];
  feeItems: FeeItem[];
}

type SubSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const emptyWorkshop: WorkshopData = {
  title: '', slug: '', subtitle: '', summary: '', content: '', coverImage: '',
  priceText: '', location: '', level: '', durationText: '', status: 'draft',
  capacity: 0, enrolledCount: 0, isFeatured: false, isPublished: false, sortOrder: 0,
  startDate: '', endDate: '', highlights: [], itinerary: [], feeItems: [],
};

const WorkshopEditorPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id || id === 'new';
  const [data, setData] = useState<WorkshopData>(emptyWorkshop);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [success, setSuccess] = useState('');
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const savedResetTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pendingPatches = useRef<Map<string, Record<string, unknown>>>(new Map());
  const pendingSenders = useRef<Map<string, (merged: Record<string, unknown>) => Promise<unknown>>>(new Map());
  const pendingErrors = useRef<Map<string, string>>(new Map());
  const inFlightKeys = useRef<Set<string>>(new Set());
  const inFlightPromises = useRef<Map<string, Promise<boolean>>>(new Map());

  const [unsavedKeys, setUnsavedKeys] = useState<Set<string>>(() => new Set());
  const [savingKeys, setSavingKeys] = useState<Set<string>>(() => new Set());
  const [itemStatus, setItemStatus] = useState<Record<string, SubSaveStatus>>({});
  const unsavedKeysRef = useRef<Set<string>>(new Set());
  const [mainDirty, setMainDirty] = useState(false);
  const { setDirty } = useUnsavedChanges();

  const dataRef = useRef(data);
  dataRef.current = data;
  const workshopIdRef = useRef<string | undefined>(id && id !== 'new' ? id : undefined);
  workshopIdRef.current = !isNew && id ? id : undefined;

  const hasUnsaved = mainDirty || unsavedKeys.size > 0 || savingKeys.size > 0;
  const isDirtyRef = useRef(hasUnsaved);
  isDirtyRef.current = hasUnsaved;
  const popGuardRef = useRef({ step: 0, reverting: false, allowLeave: false });

  useEffect(() => {
    setDirty(hasUnsaved);
    return () => setDirty(false);
  }, [hasUnsaved, setDirty]);

  useEffect(() => {
    if (!hasUnsaved) return undefined;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsaved]);

  useEffect(() => {
    const state = (window.history.state || {}) as Record<string, unknown>;
    if (typeof state.__uxcStep !== 'number') {
      window.history.replaceState({ ...state, __uxcStep: 0 }, '', window.location.href);
    }
    popGuardRef.current.step = (window.history.state as { __uxcStep?: number } | null)?.__uxcStep ?? 0;

    const onPopState = (event: PopStateEvent) => {
      const targetStep = (event.state && typeof (event.state as { __uxcStep?: unknown }).__uxcStep === 'number')
        ? (event.state as { __uxcStep: number }).__uxcStep
        : 0;
      const guard = popGuardRef.current;
      if (guard.reverting) {
        guard.reverting = false;
        guard.step = targetStep;
        return;
      }
      const delta = guard.step - targetStep;
      if (delta === 0 || !isDirtyRef.current || guard.allowLeave) {
        guard.step = targetStep;
        return;
      }
      if (window.confirm('当前页面有未保存的修改，确定离开吗？')) {
        guard.allowLeave = true;
        guard.step = targetStep;
        isDirtyRef.current = false;
        return;
      }
      guard.reverting = true;
      window.history.go(delta);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const getCurrentItemFields = useCallback((key: string): Record<string, unknown> | null => {
    const cur = dataRef.current;
    const colon = key.indexOf(':');
    const kind = key.slice(0, colon);
    const itemId = key.slice(colon + 1);
    if (kind === 'highlight') {
      const item = cur.highlights.find((h) => h.id === itemId);
      return item ? { title: item.title, content: item.content, sortOrder: item.sortOrder } : null;
    }
    if (kind === 'itinerary') {
      const item = cur.itinerary.find((d) => d.id === itemId);
      return item ? { dayIndex: item.dayIndex, title: item.title, content: item.content, sortOrder: item.sortOrder } : null;
    }
    if (kind === 'fee') {
      const item = cur.feeItems.find((f) => f.id === itemId);
      return item ? { type: item.type, content: item.content, sortOrder: item.sortOrder } : null;
    }
    return null;
  }, []);

  const clearSavedTimer = (key: string) => {
    if (savedResetTimers.current[key]) {
      clearTimeout(savedResetTimers.current[key]);
      delete savedResetTimers.current[key];
    }
  };

  const sendPatchNow = useCallback((key: string, explicitPatch?: Record<string, unknown>): Promise<boolean> => {
    clearTimeout(debounceTimers.current[key]);
    delete debounceTimers.current[key];
    clearSavedTimer(key);

    const existingPromise = inFlightPromises.current.get(key);
    if (existingPromise) {
      if (explicitPatch) {
        pendingPatches.current.set(key, { ...pendingPatches.current.get(key), ...explicitPatch });
      }
      return existingPromise.then(async (ok) => {
        if (ok && (pendingPatches.current.get(key) || unsavedKeysRef.current.has(key))) {
          const fields = getCurrentItemFields(key);
          if (fields) return sendPatchNow(key, fields);
        }
        return ok;
      });
    }

    const mergedPending = pendingPatches.current.get(key) ?? {};
    const snapshot: Record<string, unknown> = explicitPatch
      ? { ...mergedPending, ...explicitPatch }
      : { ...mergedPending };
    if (Object.keys(snapshot).length === 0) {
      return Promise.resolve(true);
    }
    pendingPatches.current.set(key, { ...mergedPending, ...snapshot });

    const sender = pendingSenders.current.get(key);
    if (!sender) return Promise.resolve(true);

    setItemStatus((prev) => ({ ...prev, [key]: 'saving' }));
    setSavingKeys((prev) => new Set(prev).add(key));

    const promise = sender(snapshot)
      .then(() => {
        const latest = pendingPatches.current.get(key) ?? {};
        const remaining: Record<string, unknown> = {};
        for (const k of Object.keys(latest)) {
          if (!Object.prototype.hasOwnProperty.call(snapshot, k) || !Object.is(latest[k], snapshot[k])) {
            remaining[k] = latest[k];
          }
        }
        if (Object.keys(remaining).length > 0) {
          pendingPatches.current.set(key, remaining);
          setItemStatus((prev) => ({ ...prev, [key]: 'saving' }));
          debounceTimers.current[key] = setTimeout(() => {
            const nextFields = getCurrentItemFields(key) ?? remaining;
            void sendPatchNow(key, nextFields);
          }, 600);
          return true;
        }
        pendingPatches.current.delete(key);
        unsavedKeysRef.current.delete(key);
        setUnsavedKeys(new Set(unsavedKeysRef.current));
        setItemStatus((prev) => ({ ...prev, [key]: 'saved' }));
        savedResetTimers.current[key] = setTimeout(() => {
          setItemStatus((prev) => (prev[key] === 'saved' ? { ...prev, [key]: 'idle' } : prev));
        }, 2000);
        return true;
      })
      .catch((err: unknown) => {
        pendingPatches.current.set(key, { ...snapshot, ...pendingPatches.current.get(key) });
        unsavedKeysRef.current.add(key);
        setUnsavedKeys(new Set(unsavedKeysRef.current));
        setItemStatus((prev) => ({ ...prev, [key]: 'error' }));
        setWarning('');
        setError(`${pendingErrors.current.get(key) || '子资源保存失败'}：${getFriendlyErrorMessage(err, '保存失败，请点击重试')}`);
        return false;
      })
      .finally(() => {
        inFlightKeys.current.delete(key);
        inFlightPromises.current.delete(key);
        setSavingKeys((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      });

    inFlightKeys.current.add(key);
    inFlightPromises.current.set(key, promise);
    return promise;
  }, [getCurrentItemFields]);

  const schedulePatchSave = useCallback(
    <T extends Record<string, unknown>>(
      key: string,
      patch: T,
      send: (merged: Record<string, unknown>) => Promise<unknown>,
      errMsg: string,
    ) => {
      clearTimeout(debounceTimers.current[key]);
      clearSavedTimer(key);
      pendingPatches.current.set(key, { ...pendingPatches.current.get(key), ...patch });
      pendingSenders.current.set(key, send);
      pendingErrors.current.set(key, errMsg);
      unsavedKeysRef.current.add(key);
      setUnsavedKeys(new Set(unsavedKeysRef.current));
      setItemStatus((prev) => (prev[key] === 'saving' ? prev : { ...prev, [key]: 'idle' }));
      debounceTimers.current[key] = setTimeout(() => {
        void sendPatchNow(key);
      }, 600);
    },
    [sendPatchNow],
  );

  const retryKey = useCallback((key: string) => {
    const fields = getCurrentItemFields(key) ?? pendingPatches.current.get(key);
    if (fields) {
      pendingPatches.current.set(key, { ...pendingPatches.current.get(key), ...fields });
    }
    void sendPatchNow(key, fields ?? undefined);
  }, [getCurrentItemFields, sendPatchNow]);

  const flushAllPending = useCallback(async (): Promise<string[]> => {
    const keys = Array.from(new Set([...unsavedKeysRef.current, ...pendingPatches.current.keys()]));
    for (const k of Object.keys(debounceTimers.current)) clearTimeout(debounceTimers.current[k]);
    if (keys.length === 0) return [];
    const results = await Promise.all(keys.map(async (key) => {
      const currentFields = getCurrentItemFields(key);
      const merged = currentFields
        ? { ...pendingPatches.current.get(key), ...currentFields }
        : pendingPatches.current.get(key);
      if (merged && Object.keys(merged).length > 0) {
        pendingPatches.current.set(key, merged);
      }
      const ok = await sendPatchNow(key, merged);
      return ok ? null : key;
    }));
    return results.filter((k): k is string => Boolean(k));
  }, [getCurrentItemFields, sendPatchNow]);

  useEffect(() => {
    if (!isNew && id) {
      setLoading(true);
      getWorkshopById(id)
        .then((res) => {
          setData({
            ...res,
            content: res.content || '',
            coverImage: res.coverImage || '',
            startDate: res.startDate ? res.startDate.split('T')[0] : '',
            endDate: res.endDate ? res.endDate.split('T')[0] : '',
            highlights: res.highlights || [],
            itinerary: [...(res.itinerary || [])].sort((a, b) => a.dayIndex - b.dayIndex || a.sortOrder - b.sortOrder),
            feeItems: res.feeItems || [],
          });
          setMainDirty(false);
          unsavedKeysRef.current.clear();
          setUnsavedKeys(new Set());
          setItemStatus({});
        })
        .catch((err) => setError(getFriendlyErrorMessage(err, '加载失败')))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
      setMainDirty(false);
    }
  }, [id, isNew]);

  useEffect(() => {
    const timers = debounceTimers.current;
    const resetTimers = savedResetTimers.current;
    const patches = pendingPatches.current;
    const senders = pendingSenders.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
      Object.values(resetTimers).forEach(clearTimeout);
      patches.forEach((merged, key) => {
        if (Object.keys(merged).length === 0) return;
        void senders.get(key)?.(merged).catch(() => undefined);
      });
      patches.clear();
    };
  }, []);

  const update = useCallback((patch: Partial<WorkshopData>) => {
    setMainDirty(true);
    setData((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSave = async () => {
    const result = workshopSchema.safeParse(data);
    if (!result.success) {
      const errors = zodFieldErrors(result.error);
      setFormErrors(errors);
      setError(summarizeFieldErrors(errors, { location: '地点', enrolledCount: '已报名人数', endDate: '结束日期' }));
      return;
    }
    setSaving(true);
    setError('');
    setWarning('');
    setSuccess('');
    setFormErrors({});
    try {
      let subFailedKeys: string[] = [];
      if (!isNew) {
        subFailedKeys = await flushAllPending();
      }
      const payload: Record<string, unknown> = {
        title: data.title,
        slug: data.slug,
        subtitle: data.subtitle,
        summary: data.summary,
        content: data.content,
        coverImage: data.coverImage,
        priceText: data.priceText,
        location: data.location,
        level: data.level,
        durationText: data.durationText,
        status: data.status,
        capacity: data.capacity ?? undefined,
        enrolledCount: data.enrolledCount,
        isFeatured: data.isFeatured,
        isPublished: data.isPublished,
        sortOrder: data.sortOrder,
        startDate: data.startDate || null,
        endDate: data.endDate || null,
      };
      if (isNew) {
        const res = await apiClient.post<{ id: string }>('/admin/workshops', payload);
        setMainDirty(false);
        unsavedKeysRef.current.clear();
        setUnsavedKeys(new Set());
        setDirty(false);
        setSuccess('创建成功');
        navigate(`/admin/workshops/edit/${res.id}`, { replace: true });
      } else {
        await apiClient.patch(`/admin/workshops/${id}`, payload);
        setMainDirty(false);
        const remainingUnsaved = unsavedKeysRef.current.size;
        if (subFailedKeys.length > 0 || remainingUnsaved > 0) {
          const count = Math.max(subFailedKeys.length, remainingUnsaved);
          setWarning(`主信息已保存（仍有 ${count} 项行程/亮点/费用未同步，请点击重试）`);
        } else {
          setSuccess('保存成功');
        }
      }
    } catch (err: unknown) {
      setError(getFriendlyErrorMessage(err, '保存失败'));
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (hasUnsaved) {
      setConfirmLeaveOpen(true);
      return;
    }
    navigate('/admin/workshops');
  };

  const handleConfirmDiscard = () => {
    setConfirmLeaveOpen(false);
    isDirtyRef.current = false;
    popGuardRef.current.allowLeave = true;
    Object.values(debounceTimers.current).forEach(clearTimeout);
    pendingPatches.current.clear();
    unsavedKeysRef.current.clear();
    setUnsavedKeys(new Set());
    setMainDirty(false);
    setDirty(false);
    navigate('/admin/workshops');
  };

  const addHighlight = async () => {
    if (!workshopIdRef.current) { setError('请先保存活动再添加亮点'); return; }
    try {
      const item = await addWorkshopHighlight(workshopIdRef.current, { title: '新亮点', content: '', sortOrder: data.highlights.length });
      setData((prev) => ({ ...prev, highlights: [...prev.highlights, item as unknown as HighlightItem] }));
    } catch (err) { setError(getFriendlyErrorMessage(err, '添加亮点失败')); }
  };

  const updateHighlight = (idx: number, patch: Partial<HighlightItem>) => {
    const item = data.highlights[idx];
    setData((prev) => {
      const next = [...prev.highlights];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, highlights: next };
    });
    if (item.id && workshopIdRef.current) {
      const wid = workshopIdRef.current;
      const itemId = item.id;
      schedulePatchSave(`highlight:${itemId}`, patch, (merged) => updateWorkshopHighlight(wid, itemId, merged), '亮点保存失败');
    }
  };

  const clearSubresourceKey = (key: string) => {
    clearTimeout(debounceTimers.current[key]);
    clearSavedTimer(key);
    pendingPatches.current.delete(key);
    pendingSenders.current.delete(key);
    unsavedKeysRef.current.delete(key);
    setUnsavedKeys(new Set(unsavedKeysRef.current));
    setItemStatus((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const removeHighlight = async (idx: number) => {
    const item = data.highlights[idx];
    if (item.id && workshopIdRef.current) {
      try { await deleteWorkshopHighlight(workshopIdRef.current, item.id); } catch (err) { setError(getFriendlyErrorMessage(err, '亮点删除失败')); return; }
      clearSubresourceKey(`highlight:${item.id}`);
    }
    setData((prev) => ({ ...prev, highlights: prev.highlights.filter((_, i) => i !== idx) }));
  };

  const addItinerary = async () => {
    if (!workshopIdRef.current) { setError('请先保存活动再添加行程'); return; }
    const nextDayIndex = data.itinerary.reduce((max, item) => Math.max(max, item.dayIndex || 0), 0) + 1;
    try {
      const item = await addWorkshopItinerary(workshopIdRef.current, { dayIndex: nextDayIndex, title: `Day ${nextDayIndex}`, content: '', sortOrder: nextDayIndex });
      const created = { ...(item as unknown as ItineraryItem), dayIndex: nextDayIndex };
      setData((prev) => ({ ...prev, itinerary: [...prev.itinerary, created] }));
    } catch (err) { setError(getFriendlyErrorMessage(err, '添加行程失败')); }
  };

  const updateItinerary = (idx: number, patch: Partial<ItineraryItem>) => {
    const item = data.itinerary[idx];
    const normalized = patch.dayIndex !== undefined
      ? { ...patch, dayIndex: Number.isFinite(patch.dayIndex) ? Math.max(1, Math.round(patch.dayIndex)) : 1 }
      : patch;
    setData((prev) => {
      const next = [...prev.itinerary];
      next[idx] = { ...next[idx], ...normalized };
      return { ...prev, itinerary: next };
    });
    if (item.id && workshopIdRef.current) {
      const wid = workshopIdRef.current;
      const itemId = item.id;
      schedulePatchSave(`itinerary:${itemId}`, normalized, (merged) => updateWorkshopItinerary(wid, itemId, merged), '行程保存失败');
    }
  };

  const removeItinerary = async (idx: number) => {
    const item = data.itinerary[idx];
    if (item.id && workshopIdRef.current) {
      try { await deleteWorkshopItinerary(workshopIdRef.current, item.id); } catch (err) { setError(getFriendlyErrorMessage(err, '行程删除失败')); return; }
      clearSubresourceKey(`itinerary:${item.id}`);
    }
    setData((prev) => ({ ...prev, itinerary: prev.itinerary.filter((_, i) => i !== idx) }));
  };

  const addFeeItem = async (type: string) => {
    if (!workshopIdRef.current) { setError('请先保存活动再添加费用项'); return; }
    try {
      const item = await addWorkshopFeeItem(workshopIdRef.current, { type, content: '', sortOrder: data.feeItems.filter((f) => f.type === type).length });
      setData((prev) => ({ ...prev, feeItems: [...prev.feeItems, item as unknown as FeeItem] }));
    } catch (err) { setError(getFriendlyErrorMessage(err, '添加费用项失败')); }
  };

  const updateFeeItem = (idx: number, patch: Partial<FeeItem>) => {
    const item = data.feeItems[idx];
    setData((prev) => {
      const next = [...prev.feeItems];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, feeItems: next };
    });
    if (item.id && workshopIdRef.current) {
      const wid = workshopIdRef.current;
      const itemId = item.id;
      schedulePatchSave(`fee:${itemId}`, patch, (merged) => updateWorkshopFeeItem(wid, itemId, merged), '费用项保存失败');
    }
  };

  const removeFeeItem = async (idx: number) => {
    const item = data.feeItems[idx];
    if (item.id && workshopIdRef.current) {
      try { await deleteWorkshopFeeItem(workshopIdRef.current, item.id); } catch (err) { setError(getFriendlyErrorMessage(err, '费用项删除失败')); return; }
      clearSubresourceKey(`fee:${item.id}`);
    }
    setData((prev) => ({ ...prev, feeItems: prev.feeItems.filter((_, i) => i !== idx) }));
  };

  const renderSubStatus = (key: string) => {
    if (!unsavedKeys.has(key) && !itemStatus[key]) return null;
    const status = itemStatus[key] || 'idle';
    return (
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
        {status === 'saving' && <Chip size="small" label="保存中…" sx={{ bgcolor: 'rgba(224,164,88,0.2)', color: 'primary.main' }} />}
        {status === 'saved' && <Chip size="small" label="已自动保存" sx={{ bgcolor: 'rgba(76,175,80,0.18)', color: '#81c784' }} />}
        {status === 'error' && <Chip size="small" label="保存失败" color="error" />}
        {status !== 'saving' && status !== 'error' && unsavedKeys.has(key) && (
          <Chip size="small" label="待保存…" sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: 'text.secondary' }} />
        )}
        {(status === 'error' || status === 'idle') && unsavedKeys.has(key) && (
          <Button
            size="small"
            variant="outlined"
            onClick={() => retryKey(key)}
            sx={{ color: 'primary.main', borderColor: 'rgba(224,164,88,0.5)', '&:hover': { borderColor: 'primary.main', bgcolor: 'rgba(224,164,88,0.08)' } }}
          >
            重试
          </Button>
        )}
        {status === 'saved' && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>已同步</Typography>
        )}
      </Stack>
    );
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress sx={{ color: 'primary.main' }} />
      </Container>
    );
  }

  const sectionSx = { mb: 6 };
  const sectionTitle = { fontSize: '1.2rem', fontWeight: 700, color: 'primary.main', mb: 3 };
  const sortedItinerary = data.itinerary
    .map((item, originalIndex) => ({ item, originalIndex }))
    .sort((a, b) => a.item.dayIndex - b.item.dayIndex || a.item.sortOrder - b.item.sortOrder);
  const errorUnsavedCount = Array.from(unsavedKeys).filter((k) => itemStatus[k] === 'error').length;

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}
      {warning && <Alert severity="warning" sx={{ mb: 3 }} onClose={() => setWarning('')}>{warning}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSuccess('')}>{success}</Alert>}
      {errorUnsavedCount > 0 && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          有 {errorUnsavedCount} 项亮点/行程/费用修改尚未同步，请点击对应项的重试
        </Alert>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: 3, mb: 4, flexWrap: 'wrap' }}>
        <Stack direction="row" spacing={2} alignItems="center">
          <IconButton aria-label="返回研学列表" onClick={handleBack} sx={{ color: 'text.secondary' }}><ArrowBack /></IconButton>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>{isNew ? '新增研学活动' : '编辑研学活动'}</Typography>
        </Stack>
        <Button variant="contained" startIcon={<Save />} onClick={handleSave} disabled={saving}>
          {saving ? '保存中...' : '保存'}
        </Button>
      </Box>

      <Box sx={sectionSx}>
        <Typography sx={sectionTitle}>基本信息</Typography>
        <Card sx={{ bgcolor: '#111', border: '1px solid #222' }}>
          <CardContent>
            <Stack spacing={2}>
              <TextField label="标题" value={data.title} onChange={(e) => update({ title: e.target.value })} fullWidth required error={!!formErrors.title} helperText={formErrors.title || ' '} />
              <TextField label="URL标识" value={data.slug} onChange={(e) => update({ slug: e.target.value })} fullWidth required error={!!formErrors.slug} helperText={formErrors.slug || '英文，如 kenya-expedition'} />
              <TextField label="副标题" value={data.subtitle} onChange={(e) => update({ subtitle: e.target.value })} fullWidth />
              <TextField label="摘要" value={data.summary} onChange={(e) => update({ summary: e.target.value })} fullWidth multiline rows={2} />
              <TextField label="活动介绍（可选）" value={data.content} onChange={(e) => update({ content: e.target.value })} fullWidth multiline rows={6} error={!!formErrors.content} helperText={formErrors.content || ' '} />
            </Stack>
          </CardContent>
        </Card>
      </Box>

      <Box sx={sectionSx}>
        <Typography sx={sectionTitle}>封面图</Typography>
        <Card sx={{ bgcolor: '#111', border: '1px solid #222' }}>
          <CardContent>
            <ImageUploader value={data.coverImage} onChange={(url) => update({ coverImage: url })} label="封面图" aspectRatio={16 / 9} />
          </CardContent>
        </Card>
      </Box>

      <Box sx={sectionSx}>
        <Typography sx={sectionTitle}>关键信息</Typography>
        <Card sx={{ bgcolor: '#111', border: '1px solid #222' }}>
          <CardContent>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="价格" value={data.priceText} onChange={(e) => update({ priceText: e.target.value })} fullWidth /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="地点" value={data.location} onChange={(e) => update({ location: e.target.value })} fullWidth error={!!formErrors.location} helperText={formErrors.location || ' '} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="等级" value={data.level} onChange={(e) => update({ level: e.target.value })} fullWidth /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="时长" value={data.durationText} onChange={(e) => update({ durationText: e.target.value })} fullWidth /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="名额" type="number" value={data.capacity} onChange={(e) => update({ capacity: e.target.value === '' ? 0 : parseInt(e.target.value, 10) })} fullWidth error={!!formErrors.capacity} helperText={formErrors.capacity || '0 表示不限名额'} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="已报名" type="number" value={data.enrolledCount} onChange={(e) => update({ enrolledCount: e.target.value === '' ? 0 : parseInt(e.target.value, 10) })} fullWidth error={!!formErrors.enrolledCount} helperText={formErrors.enrolledCount || ' '} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="开始日期" type="date" value={data.startDate} onChange={(e) => update({ startDate: e.target.value })} fullWidth InputLabelProps={{ shrink: true }} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="结束日期" type="date" value={data.endDate} onChange={(e) => update({ endDate: e.target.value })} fullWidth error={!!formErrors.endDate} helperText={formErrors.endDate || ' '} InputLabelProps={{ shrink: true }} /></Grid>
            </Grid>
          </CardContent>
        </Card>
      </Box>

      <Box sx={sectionSx}>
        <Typography sx={sectionTitle}>活动亮点</Typography>
        <Stack spacing={2}>
          {data.highlights.map((h, idx) => {
            const subKey = h.id ? `highlight:${h.id}` : `highlight:new-${idx}`;
            return (
              <Card key={h.id ?? idx} sx={{ bgcolor: '#111', border: '1px solid #222' }}>
                <CardContent>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1} justifyContent="space-between" alignItems="center" flexWrap="wrap">
                      <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>亮点 {idx + 1}</Typography>
                      {renderSubStatus(subKey)}
                    </Stack>
                    <Stack direction="row" spacing={2} alignItems="flex-start">
                      <IconButton aria-label={`删除亮点 ${idx + 1}`} onClick={() => removeHighlight(idx)} sx={{ color: '#f44336', mt: 0.5 }}><Delete /></IconButton>
                      <Stack spacing={2} sx={{ flex: 1 }}>
                        <TextField label="标题" value={h.title} onChange={(e) => updateHighlight(idx, { title: e.target.value })} fullWidth size="small" />
                        <TextField label="内容" value={h.content} onChange={(e) => updateHighlight(idx, { content: e.target.value })} fullWidth multiline rows={2} size="small" />
                      </Stack>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
          <Button startIcon={<Add />} onClick={addHighlight} sx={{ color: 'primary.main', alignSelf: 'flex-start' }}>添加亮点</Button>
        </Stack>
      </Box>

      <Box sx={sectionSx}>
        <Typography sx={sectionTitle}>行程安排</Typography>
        <Stack spacing={2}>
          {sortedItinerary.map(({ item: d, originalIndex }, displayIdx) => {
            const subKey = d.id ? `itinerary:${d.id}` : `itinerary:new-${originalIndex}`;
            return (
              <Card key={d.id ?? originalIndex} sx={{ bgcolor: '#111', border: '1px solid #222' }}>
                <CardContent>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1} justifyContent="space-between" alignItems="center" flexWrap="wrap">
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Chip label={`Day ${displayIdx + 1}`} sx={{ bgcolor: 'rgba(224,164,88,0.15)', color: 'primary.main' }} />
                        <TextField
                          label="第几天"
                          type="number"
                          size="small"
                          value={d.dayIndex}
                          onChange={(e) => updateItinerary(originalIndex, { dayIndex: parseInt(e.target.value, 10) || 1 })}
                          inputProps={{ min: 1, 'aria-label': `Day ${displayIdx + 1} 天数序号` }}
                          sx={{ width: 110 }}
                        />
                      </Stack>
                      {renderSubStatus(subKey)}
                    </Stack>
                    <Stack direction="row" spacing={2} alignItems="flex-start">
                      <IconButton aria-label={`删除行程 Day ${displayIdx + 1}`} onClick={() => removeItinerary(originalIndex)} sx={{ color: '#f44336', mt: 0.5 }}><Delete /></IconButton>
                      <Stack spacing={2} sx={{ flex: 1 }}>
                        <TextField label="标题" value={d.title} onChange={(e) => updateItinerary(originalIndex, { title: e.target.value })} fullWidth size="small" />
                        <TextField label="内容" value={d.content} onChange={(e) => updateItinerary(originalIndex, { content: e.target.value })} fullWidth multiline rows={2} size="small" />
                      </Stack>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
          <Button startIcon={<Add />} onClick={addItinerary} sx={{ color: 'primary.main', alignSelf: 'flex-start' }}>添加行程</Button>
        </Stack>
      </Box>

      <Box sx={sectionSx}>
        <Typography sx={sectionTitle}>费用说明</Typography>
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="subtitle1" sx={{ mb: 2, color: 'primary.main', fontWeight: 600 }}>费用包含</Typography>
            <Stack spacing={1.5}>
              {data.feeItems.map((f, idx) => {
                if (f.type !== 'included') return null;
                const subKey = f.id ? `fee:${f.id}` : `fee:new-${idx}`;
                return (
                  <Card key={f.id ?? idx} sx={{ bgcolor: '#111', border: '1px solid #222' }}>
                    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }} flexWrap="wrap">
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>费用包含项</Typography>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          {renderSubStatus(subKey)}
                          <IconButton aria-label="删除费用包含项" onClick={() => removeFeeItem(idx)} size="small" sx={{ color: '#f44336' }}><Delete fontSize="small" /></IconButton>
                        </Stack>
                      </Stack>
                      <TextField value={f.content} onChange={(e) => updateFeeItem(idx, { content: e.target.value })} fullWidth size="small" placeholder="费用包含项目" />
                    </CardContent>
                  </Card>
                );
              })}
              <Button startIcon={<Add />} onClick={() => addFeeItem('included')} size="small" sx={{ color: 'primary.main', alignSelf: 'flex-start' }}>添加</Button>
            </Stack>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="subtitle1" sx={{ mb: 2, color: '#888', fontWeight: 600 }}>费用不含</Typography>
            <Stack spacing={1.5}>
              {data.feeItems.map((f, idx) => {
                if (f.type !== 'excluded') return null;
                const subKey = f.id ? `fee:${f.id}` : `fee:new-${idx}`;
                return (
                  <Card key={f.id ?? idx} sx={{ bgcolor: '#111', border: '1px solid #222' }}>
                    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }} flexWrap="wrap">
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>费用不含项</Typography>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          {renderSubStatus(subKey)}
                          <IconButton aria-label="删除费用不含项" onClick={() => removeFeeItem(idx)} size="small" sx={{ color: '#f44336' }}><Delete fontSize="small" /></IconButton>
                        </Stack>
                      </Stack>
                      <TextField value={f.content} onChange={(e) => updateFeeItem(idx, { content: e.target.value })} fullWidth size="small" placeholder="费用不含项目" />
                    </CardContent>
                  </Card>
                );
              })}
              <Button startIcon={<Add />} onClick={() => addFeeItem('excluded')} size="small" sx={{ color: '#888', alignSelf: 'flex-start' }}>添加</Button>
            </Stack>
          </Grid>
        </Grid>
      </Box>

      <Divider sx={{ borderColor: '#222', my: 4 }} />

      <Box sx={sectionSx}>
        <Typography sx={sectionTitle}>设置</Typography>
        <Card sx={{ bgcolor: '#111', border: '1px solid #222' }}>
          <CardContent>
            <Stack spacing={2}>
              <FormControl fullWidth>
                <InputLabel>状态</InputLabel>
                <Select value={data.status} label="状态" onChange={(e) => update({ status: e.target.value as WorkshopStatus })}>
                  {Object.entries(statusMap).map(([key, label]) => (
                    <MenuItem key={key} value={key}>{label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField label="排序" type="number" value={data.sortOrder} onChange={(e) => update({ sortOrder: e.target.value === '' ? 0 : parseInt(e.target.value, 10) })} fullWidth />
              <Stack direction="row" spacing={4} flexWrap="wrap">
                <FormControlLabel control={<Switch checked={data.isFeatured} onChange={(e) => update({ isFeatured: e.target.checked })} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />} label="精选" />
                <FormControlLabel control={<Switch checked={data.isPublished} onChange={(e) => {
                  const checked = e.target.checked;
                  update(checked ? { isPublished: true, status: data.status === 'draft' ? 'published' : data.status } : { isPublished: false });
                }} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: 'primary.main' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: 'primary.main' } }} />} label="发布" />
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Box>

      <ConfirmDialog
        open={confirmLeaveOpen}
        title="放弃未保存修改？"
        description="当前页面还有未同步的修改（含尚未保存成功的亮点/行程/费用），离开后这些修改将丢失。确定离开吗？"
        confirmLabel="放弃并离开"
        onClose={() => setConfirmLeaveOpen(false)}
        onConfirm={handleConfirmDiscard}
      />
    </Container>
  );
};

export default WorkshopEditorPage;
