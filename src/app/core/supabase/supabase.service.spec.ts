import { TestBed } from '@angular/core/testing';
import { FakeSupabase } from './fake-supabase';
import { SUPABASE_CLIENT_FACTORY, SUPABASE_CONFIG, SupabaseService } from './supabase.service';
import { provideDemoMode } from './testing';

describe('SupabaseService', () => {
  it('is disabled in demo mode and never creates a client', async () => {
    const factory = vi.fn();
    TestBed.configureTestingModule({
      providers: [...provideDemoMode, { provide: SUPABASE_CLIENT_FACTORY, useValue: factory }],
    });
    const service = TestBed.inject(SupabaseService);
    expect(service.enabled).toBe(false);
    await expect(service.client()).rejects.toThrow();
    expect(factory).not.toHaveBeenCalled();
  });

  it('defaults to demo mode (environment.supabase is null)', () => {
    expect(TestBed.inject(SupabaseService).enabled).toBe(false);
  });

  it('creates the client once, lazily, and retries after a failed load', async () => {
    const fake = new FakeSupabase();
    const factory = vi.fn().mockRejectedValueOnce(new Error('chunk failed')).mockResolvedValue(fake);
    TestBed.configureTestingModule({
      providers: [
        { provide: SUPABASE_CONFIG, useValue: { url: 'https://x.supabase.co', publishableKey: 'k' } },
        { provide: SUPABASE_CLIENT_FACTORY, useValue: factory },
      ],
    });
    const service = TestBed.inject(SupabaseService);
    expect(service.enabled).toBe(true);
    expect(factory).not.toHaveBeenCalled();
    await expect(service.client()).rejects.toThrow('chunk failed');
    expect(await service.client()).toBe(fake);
    expect(await service.client()).toBe(fake);
    expect(factory).toHaveBeenCalledTimes(2);
  });
});
