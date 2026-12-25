type FakeSettingTarget = 'global' | 'workspace' | 'workspaceFolder'

type FakeSettingValue = boolean | number | object | string | undefined

type FakeSetting = Readonly<{
  key: string
  section?: string
  target?: FakeSettingTarget
  value: FakeSettingValue
}>

function writeSettingId({
  key,
  section = 'workbench-color-customization',
  target = 'global',
}: Omit<FakeSetting, 'value'>): string {
  return `${target}:${section}.${key}`
}

export { writeSettingId }
export type { FakeSetting, FakeSettingValue }
