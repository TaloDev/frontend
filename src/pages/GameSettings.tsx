import { IconCopy } from '@tabler/icons-react'
import { useAtomValue } from 'jotai'
import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { z, ZodError } from 'zod'
import updateGame from '../api/updateGame'
import useGameSettings from '../api/useGameSettings'
import { useVerificationKeys } from '../api/useVerificationKeys'
import AlertBanner from '../components/AlertBanner'
import Button from '../components/Button'
import ErrorMessage, { TaloError } from '../components/ErrorMessage'
import Link from '../components/Link'
import Loading from '../components/Loading'
import Page from '../components/Page'
import { SecondaryNav } from '../components/SecondaryNav'
import Select from '../components/Select'
import TextInput from '../components/TextInput'
import Tile from '../components/Tile'
import ToastContext, { ToastType } from '../components/toast/ToastContext'
import Toggle from '../components/toggles/Toggle'
import routes from '../constants/routes'
import { secondaryNavRoutes } from '../constants/secondaryNavRoutes'
import { activeGameState, SelectedActiveGame } from '../state/activeGameState'
import buildError from '../utils/buildError'

type Settings = Omit<NonNullable<ReturnType<typeof useGameSettings>['settings']>, 'gameToken'>
const defaultSettings: Settings = {
  purgeDevPlayers: false,
  purgeLivePlayers: false,
  purgeDevPlayersRetention: 60,
  purgeLivePlayersRetention: 90,
  blockAliasIdentifierProfanity: false,
  blockPropsProfanity: false,
  verifyRequests: false,
  displayNamePropKey: null,
  website: null,
  logoUrl: null,
  playerAuthActivityEnrichment: false,
  playerAuthAlphanumericCodes: false,
}

const purgeDevPlayersRetentionOptions = [
  { label: '30 days', value: 30 },
  { label: '60 days', value: 60 },
  { label: '90 days', value: 90 },
]

const purgeLivePlayersRetentionOptions = [
  { label: '60 days', value: 60 },
  { label: '90 days', value: 90 },
  { label: '3 months', value: 120 },
  { label: '6 months', value: 180 },
  { label: '1 year', value: 365 },
]

const verifyRequestsConfirmation =
  'Warning: Enabling this may block data from older game clients.\n\nPlease ensure you have configured your game to support request verification before enabling this setting.'

export default function GameSettings() {
  const activeGame = useAtomValue(activeGameState) as SelectedActiveGame
  const toast = useContext(ToastContext)

  const {
    settings: fetchedSettings,
    error: fetchError,
    loading,
    mutate,
  } = useGameSettings(activeGame)
  const [settings, setSettings] = useState<Settings>(fetchedSettings ?? defaultSettings)
  const [settingsLoaded, setSettingsLoaded] = useState(false)

  const [submitError, setSubmitError] = useState<TaloError | null>(null)

  const {
    verificationKeys,
    loading: verificationKeysLoading,
    error: verificationKeysError,
  } = useVerificationKeys(activeGame)

  const hasVerificationKeys = useMemo(() => {
    return !verificationKeysError && verificationKeys.length > 0
  }, [verificationKeys, verificationKeysError])

  useEffect(() => {
    if (fetchedSettings && !fetchError && !loading) {
      setSettings(fetchedSettings)
      setSettingsLoaded(true)
    }
  }, [fetchError, fetchedSettings, loading])

  const updateSetting = useCallback((key: keyof Settings, value: boolean | string | number) => {
    setSettings((curr) => {
      return {
        ...curr,
        [key]: value,
      }
    })
  }, [])

  const onSaveClick = useCallback(async () => {
    try {
      setSubmitError(null)

      if (settings.website) {
        const websiteSchema = z.url('Website must be a valid URL').nullable()
        await websiteSchema.parseAsync(settings.website)
      }

      if (settings.logoUrl) {
        const logoUrlSchema = z.url('Logo must be a valid URL').nullable()
        await logoUrlSchema.parseAsync(settings.logoUrl)
      }

      await updateGame(activeGame.id, settings)
      toast.trigger('Settings updated', ToastType.SUCCESS)

      if (fetchedSettings) {
        await mutate({
          settings: {
            ...settings,
            gameToken: fetchedSettings.gameToken,
          },
        })
      }
    } catch (err) {
      if (err instanceof ZodError) {
        setSubmitError(buildError({ message: err.issues[0].message }))
      } else {
        setSubmitError(buildError(err))
      }
    }
  }, [activeGame.id, settings, toast, fetchedSettings, mutate])

  const deleteLink = useMemo(() => {
    if (!fetchedSettings?.gameToken) {
      return null
    }

    const url = new URL(window.location.href)
    url.pathname = `/manage/${fetchedSettings.gameToken}/delete`
    url.search = ''
    url.hash = ''

    return url.toString()
  }, [fetchedSettings?.gameToken])

  return (
    <Page
      containerClassName='w-full md:w-2/3 lg:w-1/2'
      title={`${activeGame.name} settings`}
      isLoading={loading}
      secondaryNav={<SecondaryNav routes={secondaryNavRoutes} />}
    >
      {fetchError && <ErrorMessage error={fetchError} />}

      <div className='space-y-4'>
        <Tile
          header={<h2 className='text-xl font-semibold'>Players</h2>}
          content={
            <div className='w-full space-y-4 leading-relaxed'>
              <div className='flex items-start space-x-4'>
                <div>
                  {!settingsLoaded && (
                    <div className='mx-4'>
                      <Loading size={32} thickness={180} />
                    </div>
                  )}
                  {settingsLoaded && (
                    <Toggle
                      id='block-alias-identifier-profanity'
                      className='mt-1'
                      enabled={settings.blockAliasIdentifierProfanity}
                      onToggle={(val) => updateSetting('blockAliasIdentifierProfanity', val)}
                    />
                  )}
                </div>
                <div className='space-y-1'>
                  <p className='font-medium'>Block profanity in identifiers</p>
                  <p className='text-sm'>
                    Players will not be created if their identifiers contain profanity.
                  </p>
                </div>
              </div>

              <div className='-mx-4 h-px bg-gray-600' />

              <div className='flex items-start space-x-4'>
                <div>
                  {!settingsLoaded && (
                    <div className='mx-4'>
                      <Loading size={32} thickness={180} />
                    </div>
                  )}
                  {settingsLoaded && (
                    <Toggle
                      id='block-props-profanity'
                      className='mt-1'
                      enabled={settings.blockPropsProfanity}
                      onToggle={(val) => updateSetting('blockPropsProfanity', val)}
                    />
                  )}
                </div>
                <div className='space-y-1'>
                  <p className='font-medium'>Block profanity in props</p>
                  <p className='text-sm'>
                    Players will not be able to submit props that include profanity. This includes
                    player props, leaderboard entry props, channel props and channel storage.
                  </p>
                </div>
              </div>

              <div className='-mx-4 h-px bg-gray-600' />

              <div className='space-y-1'>
                <label htmlFor='display-name-prop-key' className='mb-2 font-semibold'>
                  Display name prop key
                </label>
                <p className='mb-2 text-sm'>
                  If set, player aliases use this prop's value as their display name.
                </p>
                <TextInput
                  id='display-name-prop-key'
                  placeholder='e.g. playerChosenName'
                  onChange={(val) => updateSetting('displayNamePropKey', val.trim())}
                  value={settings.displayNamePropKey ?? ''}
                  variant='light'
                />
              </div>
            </div>
          }
        />

        <Tile
          header={<h2 className='text-xl font-semibold'>Security</h2>}
          content={
            <div className='w-full space-y-4 leading-relaxed'>
              <div className='flex items-start space-x-4'>
                <div>
                  {!settingsLoaded && (
                    <div className='mx-4'>
                      <Loading size={32} thickness={180} />
                    </div>
                  )}
                  {settingsLoaded && (
                    <Toggle
                      id='verify-requests'
                      className='mt-1'
                      enabled={settings.verifyRequests}
                      disabled={!hasVerificationKeys}
                      onToggle={(val) => updateSetting('verifyRequests', val)}
                      evaluateToggle={(newValue) => {
                        if (newValue && !fetchedSettings?.verifyRequests) {
                          return window.confirm(verifyRequestsConfirmation)
                        }
                        return true
                      }}
                    />
                  )}
                </div>
                <div className='space-y-1'>
                  <p className='font-medium'>Verify requests</p>
                  <p className='text-sm'>
                    Enable Talo's verification system to prevent replay attacks and tampered
                    requests.
                    <br />
                    Requires Godot plugin version ≥ <strong>0.48.0</strong> or Unity package version
                    ≥ <strong>0.59.0</strong>.
                  </p>
                  {!verificationKeysLoading && !hasVerificationKeys && (
                    <AlertBanner
                      className='my-4'
                      text='You must create at least one verification key version before enabling this setting'
                    />
                  )}
                  <Link to={routes.verificationKeys}>Manage verification keys</Link>
                </div>
              </div>

              <div className='-mx-4 h-px bg-gray-600' />

              <div className='flex items-start space-x-4'>
                <div>
                  {!settingsLoaded && (
                    <div className='mx-4'>
                      <Loading size={32} thickness={180} />
                    </div>
                  )}
                  {settingsLoaded && (
                    <Toggle
                      id='player-auth-activity-enrichment'
                      className='mt-1'
                      enabled={settings.playerAuthActivityEnrichment}
                      onToggle={(val) => updateSetting('playerAuthActivityEnrichment', val)}
                    />
                  )}
                </div>
                <div className='space-y-1'>
                  <p className='font-medium'>Enrich Talo Player Auth activity</p>
                  <p className='text-sm'>
                    Store the player's IP address and user agent for every Talo Player Auth
                    activity.
                    <br />
                    Activities like registering, logging in, updating details and merging accounts
                    are visible on the player's profile.
                  </p>
                </div>
              </div>

              <div className='-mx-4 h-px bg-gray-600' />

              <div className='flex items-start space-x-4'>
                <div>
                  {!settingsLoaded && (
                    <div className='mx-4'>
                      <Loading size={32} thickness={180} />
                    </div>
                  )}
                  {settingsLoaded && (
                    <Toggle
                      id='player-auth-alphanumeric-codes'
                      className='mt-1'
                      enabled={settings.playerAuthAlphanumericCodes}
                      onToggle={(val) => updateSetting('playerAuthAlphanumericCodes', val)}
                    />
                  )}
                </div>
                <div className='space-y-1'>
                  <p className='font-medium'>Alphanumeric player auth codes</p>
                  <p className='text-sm'>
                    Use a mix of 6 letters and numbers for verification and password reset codes.
                  </p>
                </div>
              </div>
            </div>
          }
        />

        <Tile
          header={<h2 className='text-xl font-semibold'>Data retention</h2>}
          content={
            <div className='w-full space-y-4 leading-relaxed'>
              <div className='flex items-start space-x-4'>
                <div>
                  {!settingsLoaded && (
                    <div className='mx-4'>
                      <Loading size={32} thickness={180} />
                    </div>
                  )}
                  {settingsLoaded && (
                    <Toggle
                      id='purge-dev-players'
                      className='mt-1'
                      enabled={settings.purgeDevPlayers}
                      onToggle={(val) => updateSetting('purgeDevPlayers', val)}
                    />
                  )}
                </div>
                <div className='space-y-1'>
                  <p className='font-medium'>Purge dev players</p>
                  <p className='text-sm'>
                    Automatically delete players created in dev builds with no activity in the last{' '}
                    {settings.purgeDevPlayersRetention} days.
                  </p>
                </div>
              </div>

              {settings.purgeDevPlayers && (
                <div>
                  <label htmlFor='dev-players-retention' className='mb-1 block font-medium'>
                    Purge dev players after...
                  </label>
                  <Select
                    inputId='dev-players-retention'
                    options={purgeDevPlayersRetentionOptions}
                    onChange={(opt) => {
                      if (opt) {
                        updateSetting('purgeDevPlayersRetention', opt.value)
                      }
                    }}
                    defaultValue={purgeDevPlayersRetentionOptions.find(
                      (opt) => opt.value === settings.purgeDevPlayersRetention,
                    )}
                  />
                </div>
              )}

              <div className='-mx-4 h-px bg-gray-600' />

              <div className='flex items-start space-x-4'>
                <div>
                  {!settingsLoaded && (
                    <div className='mx-4'>
                      <Loading size={32} thickness={180} />
                    </div>
                  )}
                  {settingsLoaded && (
                    <Toggle
                      id='purge-live-players'
                      className='mt-1'
                      enabled={settings.purgeLivePlayers}
                      onToggle={(val) => updateSetting('purgeLivePlayers', val)}
                    />
                  )}
                </div>
                <div className='space-y-1'>
                  <p className='font-medium'>Purge live players</p>
                  <p className='text-sm'>
                    Automatically delete players with no activity in the last{' '}
                    {settings.purgeLivePlayersRetention} days.
                  </p>
                </div>
              </div>

              {settings.purgeLivePlayers && (
                <div>
                  <label htmlFor='live-players-retention' className='mb-1 block font-medium'>
                    Purge live players after...
                  </label>
                  <Select
                    inputId='live-players-retention'
                    options={purgeLivePlayersRetentionOptions}
                    onChange={(opt) => {
                      if (opt) {
                        updateSetting('purgeLivePlayersRetention', opt.value)
                      }
                    }}
                    defaultValue={purgeLivePlayersRetentionOptions.find(
                      (opt) => opt.value === settings.purgeLivePlayersRetention,
                    )}
                  />
                </div>
              )}

              {(settings.purgeLivePlayers || deleteLink) && (
                <div className='-mx-4 h-px bg-gray-600' />
              )}

              {deleteLink && (
                <div className='space-y-1'>
                  <p className='font-medium'>Delete link</p>
                  <p className='text-sm'>
                    Players can use this link to delete their Talo Player Auth accounts
                  </p>
                  <div className='mt-2 flex items-center justify-between gap-4 rounded bg-gray-900 p-4 md:inline-flex md:justify-start'>
                    <Link to={deleteLink}>{deleteLink}</Link>
                    <Button
                      variant='icon'
                      className='ml-2 rounded-full bg-indigo-500 p-1 hover:bg-indigo-600'
                      onClick={async () => {
                        await navigator.clipboard.writeText(deleteLink)
                        toast.trigger('Link copied to clipboard')
                      }}
                      icon={<IconCopy size={16} />}
                    />
                  </div>
                </div>
              )}
            </div>
          }
        />

        <Tile
          header={<h2 className='text-xl font-semibold'>Emails</h2>}
          content={
            <div className='w-full space-y-4 leading-relaxed'>
              <TextInput
                id='website'
                label='Website'
                placeholder="Your game's dedicated site, Steam page or itch.io page"
                onChange={(val) => updateSetting('website', val)}
                value={settings.website ?? ''}
                variant='light'
              />
              <TextInput
                id='logo'
                label='Logo'
                placeholder="A link to your game's logo, shown in player auth emails"
                onChange={(val) => updateSetting('logoUrl', val)}
                value={settings.logoUrl ?? ''}
                variant='light'
              />
            </div>
          }
        />
      </div>

      {submitError && <ErrorMessage error={submitError} />}

      <div className='mt-4'>
        <Button onClick={onSaveClick}>Save</Button>
      </div>
    </Page>
  )
}
