'use client';

import { useEffect, useState } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { CLIENT_ID_PATTERN, REDIRECT_URI, getCustomClientId, setCustomClientId } from '@/lib/spotify';

/** Lets people log in through their own Spotify app to get around the 5-user Personal tier limit. */
export default function ClientIdSettings() {
  const [saved, setSaved] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const current = getCustomClientId();
    setSaved(current);
    setValue(current ?? '');
    setExpanded(!!current);
  }, []);

  const valid = CLIENT_ID_PATTERN.test(value.trim());

  const save = (clientId: string | null) => {
    setCustomClientId(clientId);
    setSaved(clientId);
    setValue(clientId ?? '');
  };

  return (
    <Accordion expanded={expanded} onChange={(_, open) => setExpanded(open)} disableGutters sx={{ textAlign: 'left', mt: 5 }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 700 }}>
          {saved ? 'Using your own Spotify app' : 'Can’t log in? Use your own Spotify app'}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Typography variant="body2" color="text.secondary" component="div">
          Spotify only lets this app serve a handful of people it has added by hand. You can use it anyway by creating
          your own free Spotify app (you need Spotify Premium):
          <Box component="ol" sx={{ pl: 2.5, my: 1.5, '& li': { mb: 1 } }}>
            <li>
              Open the{' '}
              <Link href="https://developer.spotify.com/dashboard/create" target="_blank" rel="noopener noreferrer">
                Spotify Developer Dashboard
              </Link>{' '}
              and create an app. Name and description can be anything.
            </li>
            <li>
              Add this Redirect URI exactly:
              <Box
                sx={{
                  display: 'flex', alignItems: 'center', gap: 1, mt: 0.5, px: 1.5, py: 0.5,
                  bgcolor: 'rgba(255,255,255,0.06)', borderRadius: 1, fontFamily: 'monospace', wordBreak: 'break-all',
                }}
              >
                <Box component="span" sx={{ flexGrow: 1 }}>{REDIRECT_URI}</Box>
                <Tooltip title={copied ? 'Copied!' : 'Copy'}>
                  <IconButton
                    size="small"
                    aria-label="Copy redirect URI"
                    onClick={() => {
                      void navigator.clipboard.writeText(REDIRECT_URI).then(() => setCopied(true));
                    }}
                  >
                    <ContentCopyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            </li>
            <li>Tick <b>Web API</b>, agree to the terms and save.</li>
            <li>Copy the app&apos;s <b>Client ID</b> (not the secret) and paste it below.</li>
          </Box>
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'flex-start' } }}>
          <TextField
            size="small"
            label="Client ID"
            value={value}
            onChange={e => setValue(e.target.value)}
            error={value.trim() !== '' && !valid}
            helperText={value.trim() !== '' && !valid ? 'A Client ID is 32 letters and numbers' : ' '}
            sx={{ flexGrow: 1 }}
            slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off' } }}
          />
          <Button variant="outlined" disabled={!valid || value.trim() === saved} onClick={() => save(value.trim())}>
            Save
          </Button>
          {saved && <Button onClick={() => save(null)}>Use default</Button>}
        </Stack>
        {saved && (
          <Alert severity="success" sx={{ mt: 1 }}>
            Saved. &ldquo;Log in with Spotify&rdquo; will now use your app. It&apos;s only stored in this browser.
          </Alert>
        )}
      </AccordionDetails>
    </Accordion>
  );
}
