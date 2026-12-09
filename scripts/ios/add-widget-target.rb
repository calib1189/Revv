# Adds the SorzaWidget home screen widget extension (ios/App/SorzaWidget)
# to the Xcode project, embedded in the app. Run by the iOS TestFlight
# workflow before it archives: the project is edited by script rather
# than committed by hand because the app is developed on Windows, with no
# Xcode to make or check the change. Safe to run twice; a project that
# already has the target is left alone.
#
# Uses the xcodeproj gem, which ships with CocoaPods on GitHub's macOS
# runners.
require "xcodeproj"

PROJECT = File.expand_path("../../ios/App/App.xcodeproj", __dir__)
NAME = "SorzaWidget"

project = Xcodeproj::Project.open(PROJECT)
if project.targets.any? { |t| t.name == NAME }
  puts "#{NAME} is already in the project."
  exit 0
end

app = project.targets.find { |t| t.name == "App" } or abort("No App target in #{PROJECT}")

widget = project.new_target(:app_extension, NAME, :ios, "16.0", nil, :swift)

group = project.main_group.new_group(NAME, NAME)
source = group.new_reference("SorzaWidget.swift")
wordmark = group.new_reference("SorzaWordmark.png")
group.new_reference("Info.plist")
group.new_reference("SorzaWidget.entitlements")
widget.add_file_references([source])
widget.add_system_frameworks(%w[WidgetKit SwiftUI])
widget.add_resources([wordmark])

widget.build_configurations.each do |config|
  s = config.build_settings
  s["PRODUCT_NAME"] = "$(TARGET_NAME)"
  s["PRODUCT_BUNDLE_IDENTIFIER"] = "com.sorza.app.SorzaWidget"
  s["INFOPLIST_FILE"] = "#{NAME}/Info.plist"
  s["GENERATE_INFOPLIST_FILE"] = "NO"
  s["CODE_SIGN_ENTITLEMENTS"] = "#{NAME}/SorzaWidget.entitlements"
  s["CODE_SIGN_STYLE"] = "Automatic"
  s["SWIFT_VERSION"] = "5.0"
  s["IPHONEOS_DEPLOYMENT_TARGET"] = "16.0"
  s["TARGETED_DEVICE_FAMILY"] = "1,2"
  s["SKIP_INSTALL"] = "YES"
  s["APPLICATION_EXTENSION_API_ONLY"] = "YES"
  # The workflow passes the real values on the command line, which
  # applies them to every target, so the app and widget always match.
  s["MARKETING_VERSION"] = "1.0"
  s["CURRENT_PROJECT_VERSION"] = "1"
  s["LD_RUNPATH_SEARCH_PATHS"] = ["$(inherited)", "@executable_path/Frameworks", "@executable_path/../../Frameworks"]
end

app.add_dependency(widget)
embed = app.copy_files_build_phases.find { |p| p.symbol_dst_subfolder_spec == :plug_ins } ||
        app.new_copy_files_build_phase("Embed Foundation Extensions")
embed.symbol_dst_subfolder_spec = :plug_ins
embed.add_file_reference(widget.product_reference, true).settings = { "ATTRIBUTES" => ["RemoveHeaderOnCopy"] }

project.save
puts "Added #{NAME} to #{PROJECT}."
