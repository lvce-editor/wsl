import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'wsl.connect-distro'

export const test: Test = async ({ Command, expect, Explorer, FileSystem, Locator, QuickPick, SideBar, Wsl }) => {
  await Wsl.enableExtension()
  await QuickPick.open()
  // Keep the command prefix: unprefixed input searches workspace files.
  await QuickPick.setValue('>WSL: Connect to WSL using Distro...')
  await QuickPick.selectItem('WSL: Connect to WSL using Distro...', { waitUntil: 'quickPick' })

  const distroItems = Locator('.QuickPickItem')
  const firstDistro = distroItems.nth(0)
  await expect(firstDistro).toBeVisible()
  const installItems = Locator('.QuickPickItem', { hasText: 'Install New' })
  await expect(installItems).toHaveCount(0)
  await QuickPick.selectIndex(0)

  // Extension commands finish asynchronously; wait for the connected Explorer.
  await SideBar.open('Explorer')
  const bootEntry = Locator('.Explorer .TreeItem[aria-label="boot"]')
  // eslint-disable-next-line e2e/no-manual-retry -- Explorer must refresh after the separate WSL process changes the workspace.
  for (let i = 0; i < 8; i++) {
    await Explorer.refresh()
    try {
      // eslint-disable-next-line e2e/no-manual-retry -- A failed assertion triggers another Explorer refresh.
      await expect(bootEntry).toBeVisible()
      break
    } catch {
      // Refresh until the extension's workspace update has rendered.
    }
  }
  await expect(bootEntry).toBeVisible()
  const workspaceUri = await Command.execute('Workspace.getUri')
  if (typeof workspaceUri !== 'string' || !workspaceUri.startsWith('wsl://')) {
    throw new Error(`Expected a WSL workspace URI, received ${String(workspaceUri)}`)
  }
  const entries = await FileSystem.readDir(workspaceUri)
  if (entries.every((entry: { readonly name: string }) => entry.name !== 'boot')) {
    throw new Error(`WSL workspace ${workspaceUri} root did not contain /boot`)
  }

  await QuickPick.open()
  await QuickPick.setValue('>WSL: Show Log')
  await QuickPick.selectItem('WSL: Show Log', { waitUntil: 'done' })
  const outputChannel = Locator('[name="output"]')
  const outputContent = Locator('.OutputContent')
  await expect(outputContent).toBeVisible()
  await expect(outputChannel).toHaveValue('wsl')
  await expect(outputContent).toContainText('Starting WSL connection')
  await expect(outputContent).toContainText('Connected to WSL distribution:')
}
