Pod::Spec.new do |s|
  s.name           = 'KairoBlocker'
  s.version        = '1.0.0'
  s.summary        = 'Kairo cross-platform screen time and app blocker native module'
  s.description    = 'Integrates Apple FamilyControls, ManagedSettings, and DeviceActivity for Kairo.'
  s.license        = 'MIT'
  s.author         = 'Kairo Contributors'
  s.homepage       = 'https://github.com/kairo-app/kairo'
  s.platforms      = { :ios => '16.0' }
  s.swift_version  = '5.9'
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
