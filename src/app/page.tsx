'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Step from '@mui/material/Step';
import StepButton from '@mui/material/StepButton';
import Stepper from '@mui/material/Stepper';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import RefreshIcon from '@mui/icons-material/Refresh';
import { getSdk, hasSession } from '@/lib/spotify';
import {
  PlaylistSummary, UserSummary, clearCache, fetchCurrentUser, fetchPlaylists, getCachedPlaylists, getPlaylistTracks,
} from '@/lib/library';
import { PlaylistWithTracks } from '@/lib/compare';
import PlaylistPicker from '@/components/PlaylistPicker';
import Results from '@/components/Results';
import ClientIdSettings from '@/components/ClientIdSettings';
import { SpotifyAttribution } from '@/components/spotify';

type AuthState = 'checking' | 'anonymous' | 'ready';

type RunState =
  | { status: 'idle' }
  | { status: 'loading'; done: number; total: number; fromCache: number; current: string; tracksLoaded: number }
  | { status: 'done'; target: PlaylistWithTracks; others: PlaylistWithTracks[]; unavailable: PlaylistSummary[] }
  | { status: 'error'; message: string };

const selectionKey = (userId: string) => `inlop:selection:${userId}`;

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

function Footer() {
  return (
    <Box component="footer" sx={{ py: 4, mt: 'auto' }}>
      <Container maxWidth="lg">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="caption" color="text.secondary">
            Not affiliated with or endorsed by Spotify. Your library data is only stored in this browser.{' '}
            <Link href="https://github.com/ROODAY/Im-Not-Like-Other-Playlists" target="_blank" rel="noopener noreferrer" color="inherit">
              Source on GitHub
            </Link>
          </Typography>
          <SpotifyAttribution />
        </Stack>
      </Container>
    </Box>
  );
}

function LoginScreen({ error }: { error?: string }) {
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 8, md: 14 }, textAlign: 'center' }}>
      <Typography variant="h3" component="h1" sx={{ fontWeight: 800, mb: 2 }}>
        I&apos;m Not Like Other Playlists!
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 4 }}>
        Pick a playlist and see which of its songs are already in your other playlists, or repeated in the
        playlist itself, so every playlist stays unique.
      </Typography>
      {error && <Alert severity="error" sx={{ mb: 3, textAlign: 'left' }}>{error}</Alert>}
      <Button
        variant="contained"
        color="secondary"
        size="large"
        onClick={() => { void getSdk().authenticate(); }}
        sx={{ px: 4, py: 1.5 }}
      >
        Log in with Spotify
      </Button>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
        Read-only access to your playlists. Nothing is changed in your Spotify account.
      </Typography>
      <ClientIdSettings />
    </Container>
  );
}

export default function Home() {
  const [auth, setAuth] = useState<AuthState>('checking');
  const [authError, setAuthError] = useState<string>();
  const [user, setUser] = useState<UserSummary>();
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string>();

  const [step, setStep] = useState(0);
  const [targetId, setTargetId] = useState<string>();
  const [checkIds, setCheckIds] = useState<Set<string>>(new Set());
  const [run, setRun] = useState<RunState>({ status: 'idle' });
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  const byId = useMemo(() => new Map(playlists.map(p => [p.id, p])), [playlists]);
  const target = targetId ? byId.get(targetId) : undefined;
  const checks = useMemo(
    () => Array.from(checkIds).map(id => byId.get(id)).filter((p): p is PlaylistSummary => !!p && p.id !== targetId),
    [checkIds, byId, targetId],
  );

  const refreshPlaylists = useCallback(async (u: UserSummary) => {
    setRefreshing(true);
    setLoadError(undefined);
    try {
      setPlaylists(await fetchPlaylists(u.id));
    } catch (e) {
      setLoadError(`Couldn't load your playlists: ${errorMessage(e)}`);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Sign-in: only touch the SDK when returning from Spotify or holding a token,
  // so first-time visitors see the landing page instead of an instant redirect.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('error')) {
      setAuthError(params.get('error') === 'access_denied'
        ? 'Spotify login was cancelled.'
        : `Spotify login failed: ${params.get('error')}`);
      window.history.replaceState({}, document.title, window.location.pathname);
      setAuth('anonymous');
      return;
    }

    (async () => {
      if (!(await hasSession())) {
        setAuth('anonymous');
        return;
      }
      try {
        const { authenticated } = await getSdk().authenticate();
        if (!authenticated) return; // redirecting to Spotify
        const u = await fetchCurrentUser();
        setUser(u);
        setAuth('ready');

        const saved = localStorage.getItem(selectionKey(u.id));
        if (saved) {
          const { target, checks } = JSON.parse(saved) as { target?: string; checks?: string[] };
          setTargetId(target);
          setCheckIds(new Set(checks ?? []));
          if (target) setStep(1);
        }

        // Show the cached list instantly, then refresh it in the background.
        const cached = await getCachedPlaylists(u.id);
        if (cached) setPlaylists(cached);
        await refreshPlaylists(u);
      } catch (e) {
        getSdk().logOut();
        setAuthError(errorMessage(e));
        setAuth('anonymous');
      }
    })();
  }, [refreshPlaylists]);

  useEffect(() => {
    if (!user) return;
    localStorage.setItem(selectionKey(user.id), JSON.stringify({ target: targetId, checks: Array.from(checkIds) }));
  }, [user, targetId, checkIds]);

  const runComparison = async () => {
    if (!target || checks.length === 0) return;
    setStep(2);
    const all = [target, ...checks];
    let done = 0;
    let fromCache = 0;
    let tracksLoaded = 0;
    setRun({ status: 'loading', done, total: all.length, fromCache, current: target.name, tracksLoaded });

    const unavailable: PlaylistSummary[] = [];
    try {
      const loaded = await Promise.all(all.map(async (playlist, index) => {
        let counted = 0;
        try {
          const { tracks, source } = await getPlaylistTracks(playlist, loaded => {
            tracksLoaded += loaded - counted;
            counted = loaded;
            setRun(r => (r.status === 'loading' ? { ...r, tracksLoaded, current: playlist.name } : r));
          });
          if (source === 'cache') {
            fromCache++;
            tracksLoaded += tracks.length;
          }
          return { playlist, tracks };
        } catch (e) {
          if (index === 0) throw e; // the target itself must load
          unavailable.push(playlist);
          return null;
        } finally {
          done++;
          setRun(r => (r.status === 'loading' ? { ...r, done, fromCache, tracksLoaded } : r));
        }
      }));
      const [targetData, ...rest] = loaded;
      setRun({
        status: 'done',
        target: targetData!,
        others: rest.filter((x): x is PlaylistWithTracks => x !== null),
        unavailable,
      });
    } catch (e) {
      setRun({ status: 'error', message: `Couldn't load "${target.name}": ${errorMessage(e)}` });
    }
  };

  const logOut = async () => {
    setMenuAnchor(null);
    if (user) localStorage.removeItem(selectionKey(user.id));
    getSdk().logOut();
    await clearCache();
    window.location.reload();
  };

  const resetCache = async () => {
    setMenuAnchor(null);
    await clearCache();
    if (user) await refreshPlaylists(user);
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: '#000', borderBottom: '1px solid #282828' }}>
        <Toolbar sx={{ gap: 1.5 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, images are unoptimized in the static export */}
          <img src={`${process.env.BASE_PATH ?? ''}/logo.svg`} alt="" width={32} height={32} />
          <Typography variant="h6" component="div" sx={{ fontWeight: 800, flexGrow: 1 }} noWrap>
            I&apos;m Not Like Other Playlists!
          </Typography>
          {user && (
            <>
              <IconButton onClick={e => setMenuAnchor(e.currentTarget)} aria-label="Account menu" sx={{ p: 0.5 }}>
                <Avatar src={user.imageUrl} alt={user.displayName} sx={{ width: 32, height: 32 }}>
                  {user.displayName[0]?.toUpperCase()}
                </Avatar>
              </IconButton>
              <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}>
                <MenuItem disabled>Logged in as {user.displayName}</MenuItem>
                <MenuItem component="a" href={user.url} target="_blank" rel="noopener noreferrer">
                  Open profile on Spotify
                </MenuItem>
                <MenuItem onClick={resetCache}>Clear cached playlists</MenuItem>
                <MenuItem onClick={logOut}>Log out</MenuItem>
              </Menu>
            </>
          )}
        </Toolbar>
      </AppBar>

      {auth === 'checking' && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 16 }}><CircularProgress /></Box>
      )}

      {auth === 'anonymous' && <LoginScreen error={authError} />}

      {auth === 'ready' && (
        <Container maxWidth="lg" sx={{ py: 3 }}>
          <Stepper nonLinear activeStep={step} sx={{ mb: 3 }}>
            <Step completed={!!target}>
              <StepButton onClick={() => setStep(0)} optional={target && <Typography variant="caption" noWrap>{target.name}</Typography>}>
                Choose a playlist
              </StepButton>
            </Step>
            <Step completed={checks.length > 0}>
              <StepButton onClick={() => target && setStep(1)} disabled={!target}
                optional={checks.length > 0 && <Typography variant="caption">{checks.length} selected</Typography>}>
                Compare against
              </StepButton>
            </Step>
            <Step>
              <StepButton onClick={runComparison} disabled={!target || checks.length === 0}>
                Results
              </StepButton>
            </Step>
          </Stepper>

          {loadError && <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>}
          {refreshing && <LinearProgress sx={{ mb: 2 }} />}

          {step === 0 && (
            <>
              <Typography variant="h5" sx={{ fontWeight: 800, mb: 2 }}>Which playlist should be unique?</Typography>
              <PlaylistPicker
                playlists={playlists}
                currentUserId={user?.id}
                isSelected={p => p.id === targetId}
                onToggle={p => {
                  setTargetId(p.id);
                  setStep(1);
                  window.scrollTo({ top: 0 });
                }}
                toolbar={() => (
                  <Button startIcon={<RefreshIcon />} onClick={() => user && refreshPlaylists(user)} disabled={refreshing}>
                    Refresh
                  </Button>
                )}
              />
            </>
          )}

          {step === 1 && target && (
            <>
              <Typography variant="h5" sx={{ fontWeight: 800, mb: 2 }}>
                Compare &ldquo;{target.name}&rdquo; against&hellip;
              </Typography>
              <PlaylistPicker
                playlists={playlists}
                currentUserId={user?.id}
                isSelected={p => checkIds.has(p.id) && p.id !== targetId}
                isDisabled={p => p.id === targetId}
                onToggle={p => setCheckIds(prev => {
                  const next = new Set(prev);
                  if (next.has(p.id)) next.delete(p.id);
                  else next.add(p.id);
                  return next;
                })}
                toolbar={visible => (
                  <Stack direction="row" spacing={1}>
                    <Button onClick={() => setCheckIds(prev => new Set([...Array.from(prev), ...visible.map(p => p.id)]))}>
                      Select all{visible.length !== playlists.length ? ' shown' : ''}
                    </Button>
                    <Button onClick={() => setCheckIds(new Set())} disabled={checkIds.size === 0}>Clear</Button>
                  </Stack>
                )}
              />
              <Paper
                elevation={8}
                sx={{
                  position: 'sticky', bottom: 16, mt: 3, p: 1.5, pl: 2.5, display: 'flex', alignItems: 'center', gap: 2,
                }}
              >
                <Typography sx={{ flexGrow: 1 }}>
                  {checks.length === 0
                    ? 'Select the playlists to compare against.'
                    : `${checks.length} playlist${checks.length === 1 ? '' : 's'} selected`}
                </Typography>
                <Button variant="contained" color="secondary" disabled={checks.length === 0} onClick={runComparison}>
                  Find duplicates
                </Button>
              </Paper>
            </>
          )}

          {step === 2 && (
            <>
              {run.status === 'loading' && (
                <Paper variant="outlined" sx={{ p: 3 }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    Loading playlists… {run.done} / {run.total}
                  </Typography>
                  <LinearProgress variant="determinate" value={(run.done / run.total) * 100} sx={{ mb: 1.5 }} />
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {run.tracksLoaded.toLocaleString()} tracks loaded
                    {run.fromCache > 0 && ` · ${run.fromCache} unchanged playlist${run.fromCache === 1 ? '' : 's'} from cache`}
                    {' · '}{run.current}
                  </Typography>
                </Paper>
              )}
              {run.status === 'error' && (
                <Alert severity="error" action={<Button color="inherit" onClick={runComparison}>Retry</Button>}>
                  {run.message}
                </Alert>
              )}
              {run.status === 'done' && (
                <Results target={run.target} others={run.others} unavailable={run.unavailable} />
              )}
            </>
          )}
        </Container>
      )}

      <Footer />
    </Box>
  );
}
