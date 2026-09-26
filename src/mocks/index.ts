import type { AxiosAdapter, AxiosRequestConfig, AxiosResponse } from 'axios';
import type { ApiResponse, PaginatedData } from '@/types/api';
import { mockSiteConfig } from './siteConfig';
import { mockGalleryWorks } from './gallery';
import { mockVideos } from './videos';
import { mockWorkshops, mockWorkshopDetail } from './workshops';

const mockCategories = [
  { id: 'cat_portrait', name: '人像', slug: 'portrait', parentId: null, sortOrder: 1, isVisible: true, children: [
    { id: 'cat_private', name: '私房', slug: 'private', parentId: 'cat_portrait', sortOrder: 1, isVisible: true },
  ]},
  { id: 'cat_landscape', name: '风景', slug: 'landscape', parentId: null, sortOrder: 2, isVisible: true, children: [
    { id: 'cat_mountain', name: '山峦', slug: 'mountain', parentId: 'cat_landscape', sortOrder: 1, isVisible: true },
  ]},
  { id: 'cat_county', name: '县城', slug: 'county', parentId: null, sortOrder: 3, isVisible: true, children: [] },
  { id: 'cat_stars', name: '星空', slug: 'stars', parentId: null, sortOrder: 4, isVisible: true, children: [] },
];

type MockEnrollment = {
  id: string;
  workshopId: string;
  name: string;
  phone: string;
  wechat: string | null;
  email: string | null;
  message: string | null;
  status: 'new' | 'contacted' | 'confirmed' | 'cancelled';
  createdAt: string;
};

const mockWorkshopEnrollments: MockEnrollment[] = [
  {
    id: 'enrollment_001',
    workshopId: 'workshop_kenya_2025',
    name: '林知夏',
    phone: '13800001234',
    wechat: 'linzhixia_photo',
    email: 'linzhixia@example.com',
    message: '希望了解住宿和器材建议。',
    status: 'new',
    createdAt: '2026-07-28T09:30:00.000Z',
  },
  {
    id: 'enrollment_002',
    workshopId: 'workshop_001',
    name: '周远',
    phone: '13900005678',
    wechat: null,
    email: 'zhouyuan@example.com',
    message: '有两年人像拍摄经验。',
    status: 'contacted',
    createdAt: '2026-07-26T14:10:00.000Z',
  },
];

function getMockData(data: unknown): Record<string, unknown> {
  if (typeof data === 'string') {
    try {
      const parsed: unknown = JSON.parse(data);
      return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : {};
    } catch {
      return {};
    }
  }
  return data && typeof data === 'object' ? data as Record<string, unknown> : {};
}

const mockMediaAssets = [
  { id: 'media_001', url: 'https://picsum.photos/seed/p1/800/600.jpg', thumbnailUrl: null, mediumUrl: null, detailUrl: null, fileName: 'DSC0001.jpg', fileType: 'jpeg', mimeType: 'image/jpeg', width: 800, height: 600, sizeBytes: 245000, createdAt: new Date().toISOString() },
  { id: 'media_002', url: 'https://picsum.photos/seed/p2/1200/800.jpg', thumbnailUrl: null, mediumUrl: null, detailUrl: null, fileName: 'hero-bg.jpg', fileType: 'jpeg', mimeType: 'image/jpeg', width: 1200, height: 800, sizeBytes: 520000, createdAt: new Date().toISOString() },
];

/** 把 config.params（axios 不会自动拼进自定义 adapter 的 URL）与 URL 查询串合并成统一的查询参数 */
function getQueryParams(url: string, params?: Record<string, unknown>): URLSearchParams {
  const search = new URLSearchParams();
  const qsIndex = url.indexOf('?');
  if (qsIndex >= 0) {
    new URLSearchParams(url.slice(qsIndex + 1)).forEach((value, key) => search.append(key, value));
  }
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) {
      value.forEach((item) => search.append(key, String(item)));
    } else if (typeof value === 'object') {
      Object.entries(value as Record<string, unknown>).forEach(([sub, subValue]) => search.append(`${key}[${sub}]`, String(subValue)));
    } else {
      search.append(key, String(value));
    }
  });
  return search;
}

function listResponse<T>(items: T[], query: URLSearchParams, defaultPageSize = 12): ApiResponse<PaginatedData<T>> {
  const page = Math.max(1, parseInt(query.get('page') || '', 10) || 1);
  const pageSize = Math.max(1, parseInt(query.get('pageSize') || '', 10) || defaultPageSize);
  const start = (page - 1) * pageSize;
  return paginated(items.slice(start, start + pageSize), page, pageSize);
}

function ok<T>(data: T): ApiResponse<T> {
  return { code: 0, message: 'ok', data };
}

function paginated<T>(items: T[], page = 1, pageSize = 12): ApiResponse<PaginatedData<T>> {
  const total = items.length;
  const totalPages = Math.ceil(total / pageSize);
  return ok({
    items,
    pagination: { page, pageSize, total, totalPages },
  });
}

function getMockResponse(method: string, url: string, _data?: unknown, params?: Record<string, unknown>): ApiResponse<unknown> | null {
  const path = url.split('?')[0];
  const key = `${method} ${path}`;
  const query = getQueryParams(url, params);

  // slug 查重：需要解析 query 参数，单独处理（routes 表用纯路径匹配）
  if (method === 'GET' && path === '/admin/gallery/works/check-slug') {
    const slug = query.get('slug') || '';
    const excludeId = query.get('excludeId') || undefined;
    const isOwn = (s: string) => !!excludeId && !!mockGalleryWorks.find((w) => w.slug === s && w.id === excludeId);
    const taken = (s: string) => mockGalleryWorks.some((w) => w.slug === s) && !isOwn(s);
    if (!taken(slug)) return ok({ available: true, suggestion: slug });
    let suffix = 2;
    while (suffix <= 100) {
      const candidate = `${slug}-${suffix}`;
      if (!taken(candidate)) return ok({ available: false, suggestion: candidate });
      suffix++;
    }
    return ok({ available: false, suggestion: `${slug}-${Date.now()}` });
  }

  const contains = (text: string | undefined, keyword: string) => !!text && text.toLowerCase().includes(keyword.toLowerCase());

  const routes: Record<string, () => ApiResponse<unknown>> = {
    'GET /site/config': () => ok(mockSiteConfig),
    'GET /gallery/categories': () => ok(mockCategories),
    'GET /gallery/works': () => {
      const category = query.get('category') || '';
      const keyword = query.get('keyword') || '';
      const featured = query.get('featured') === 'true';
      const filtered = mockGalleryWorks.filter((w) =>
        (!category || w.category?.slug === category)
        && (!featured || w.isFeatured)
        && (!keyword || contains(w.title, keyword) || contains(w.summary, keyword)));
      return listResponse(filtered, query);
    },
    'GET /videos': () => {
      const category = query.get('category') || '';
      const filtered = mockVideos.filter((v) => (!category || v.category === category));
      return listResponse(filtered, query);
    },
    'GET /workshops': () => {
      const status = query.get('status') || '';
      const keyword = query.get('keyword') || '';
      const featured = query.get('featured') === 'true';
      const filtered = mockWorkshops.filter((w) =>
        (!status || w.status === status)
        && (!featured || w.isFeatured)
        && (!keyword || contains(w.title, keyword) || contains(w.summary, keyword)));
      return listResponse(filtered, query);
    },
    'POST /leads/contact': () => ok({ id: `mock_${Date.now()}` }),
    'POST /leads/workshop-enrollments': () => ok({ id: `mock_${Date.now()}` }),
    'POST /admin/auth/login': () => ok({
      accessToken: 'mock_jwt_token_' + Date.now(),
      user: { id: 'user_001', email: 'admin@xoice.com', name: 'Xoice', role: 'admin' },
    }),
    'GET /admin/auth/me': () => ok({ id: 'user_001', email: 'admin@xoice.com', name: 'Xoice', role: 'admin' }),
    'POST /admin/auth/change-password': () => ok({ success: true }),
    'POST /admin/auth/change-email': () => ok({ success: true, email: 'new@example.com' }),
    'GET /admin/gallery/categories': () => ok(mockCategories),
    'POST /admin/gallery/categories': () => ok({ id: `mock_cat_${Date.now()}`, name: '新分类', slug: 'new-cat', parentId: null, sortOrder: 0, isVisible: true, children: [] }),
    'GET /admin/gallery/works': () => listResponse(mockGalleryWorks, query, 100),
    'POST /admin/gallery/works': () => ok({ id: `mock_work_${Date.now()}` }),
    'GET /admin/videos': () => listResponse(mockVideos, query, 100),
    'POST /admin/videos': () => ok({ id: `mock_video_${Date.now()}` }),
    'GET /admin/workshops': () => listResponse(mockWorkshops, query, 100),
    'POST /admin/workshops': () => ok({ id: `mock_workshop_${Date.now()}` }),
    'GET /admin/leads/contact': () => paginated([]),
    'GET /admin/leads/workshop-enrollments': () => listResponse(mockWorkshopEnrollments, query, 20),
    'POST /admin/media/upload': () => ok({
      id: `mock_media_${Date.now()}`,
      url: `https://picsum.photos/seed/upload${Date.now()}/800/600.jpg`,
      thumbnailUrl: null,
      mediumUrl: null,
      detailUrl: null,
      fileName: 'uploaded.jpg',
      width: 800,
      height: 600,
      sizeBytes: 102400,
    }),
    'GET /admin/site/config': () => ok(mockSiteConfig),
    'PUT /admin/site/config': () => ok(mockSiteConfig),
    'GET /admin/media': () => {
      const type = query.get('type') || '';
      const q = query.get('q') || '';
      const filtered = mockMediaAssets.filter((m) =>
        (!type || m.fileType === type)
        && (!q || contains(m.fileName, q)));
      return listResponse(filtered, query, 20);
    },
  };

  if (key in routes) {
    return routes[key]();
  }

  if (path.startsWith('/gallery/works/')) {
    const slug = path.split('/gallery/works/')[1];
    if (slug) {
      const work = mockGalleryWorks.find((w) => w.slug === slug);
      if (work) {
        return ok({ ...work, description: `${work.title}的完整介绍。`, images: [work.coverImage], location: '中国', shootDate: work.publishedAt, cameraInfo: 'Sony A7R5 + 70-200GM' });
      }
    }
  }

  if (path.startsWith('/admin/gallery/works/') && (method === 'PATCH' || method === 'DELETE')) {
    return ok({ success: true });
  }
  if (path.startsWith('/admin/gallery/categories/') && (method === 'PATCH' || method === 'DELETE')) {
    return ok({ success: true });
  }
  if (path.startsWith('/admin/videos/') && (method === 'PATCH' || method === 'DELETE')) {
    return ok({ success: true });
  }
  if (path.startsWith('/admin/workshops/') && (method === 'PATCH' || method === 'DELETE')) {
    return ok({ success: true });
  }
  if (path.startsWith('/admin/media/') && method === 'PATCH') { return ok({ id: path.split('/').pop(), fileName: 'renamed.jpg' }); }
  if (path.startsWith('/admin/media/') && method === 'DELETE') {
    return ok({ success: true });
  }

  if (path.startsWith('/workshops/')) {
    const slug = path.split('/workshops/')[1];
    if (slug === mockWorkshopDetail.slug) {
      return ok(mockWorkshopDetail);
    }
    const ws = mockWorkshops.find((w) => w.slug === slug);
    if (ws) {
      return ok({ ...ws, content: ws.summary, highlights: [], itinerary: [], feeIncludes: [], feeExcludes: [], contact: mockSiteConfig.contact });
    }
  }

  if (path.startsWith('/admin/leads/contact/') && path.endsWith('/status')) { return ok({ success: true }); }
  if (path.startsWith('/admin/leads/contact/') && method === 'DELETE') { return ok({ success: true }); }

  if (path.startsWith('/admin/leads/workshop-enrollments/') && path.endsWith('/status') && method === 'PATCH') {
    const id = path.split('/').at(-2);
    const status = getMockData(_data).status;
    const enrollment = mockWorkshopEnrollments.find((item) => item.id === id);
    if (!enrollment || typeof status !== 'string') return ok({ success: false });
    if (status === 'new' || status === 'contacted' || status === 'confirmed' || status === 'cancelled') {
      enrollment.status = status;
    }
    return ok({ ...enrollment });
  }

  return { code: 40002, message: 'Not found', data: null };
}

export function createMockAdapter(): AxiosAdapter {
  return (config: AxiosRequestConfig) => {
    return new Promise<AxiosResponse>((resolve) => {
      const method = (config.method || 'get').toUpperCase();
      const url = config.url || '';
      const params = config.params as Record<string, unknown> | undefined;
      const mockData = getMockResponse(method, url, config.data, params);

      setTimeout(() => {
        resolve({
          data: mockData,
          status: 200,
          statusText: 'OK',
          headers: {},
          config: { ...config } as unknown as AxiosResponse['config'],
        });
      }, 100);
    });
  };
}
