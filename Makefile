SHELL := /bin/bash
STAGE := $(shell mktemp -d)/build
APP := $(STAGE)/Codex Crew.app
WORK := $(STAGE)/tools
SWIFT := swiftc -swift-version 5 -module-cache-path $(WORK)/cache -target arm64-apple-macos13
.PHONY: build run demo assets package test deps ui
deps:
	@xcrun --find swiftc
	@node -v
$(WORK)/Crew: native/*.swift
	mkdir -p $(WORK)
	$(SWIFT) -O $^ -o $@
build: $(WORK)/Crew
	mkdir -p "$(APP)/Contents/"{MacOS,Resources/web}
	cp $(WORK)/Crew "$(APP)/Contents/MacOS/Crew"
	cp native/Info.plist "$(APP)/Contents/"
	cp web/* "$(APP)/Contents/Resources/web/"
	if test -f assets/Crew.icns; then cp assets/Crew.icns "$(APP)/Contents/Resources/"; fi
	xattr -d com.apple.FinderInfo "$(APP)" 2>/dev/null || true
	codesign --force --sign - "$(APP)"
	ditto --noextattr "$(APP)" "../Codex Crew.app"
run: build
	open "../Codex Crew.app"
demo: build
	open -n "../Codex Crew.app" --args --demo
assets:
	mkdir -p $(WORK)/Crew.iconset
	$(SWIFT) tools/Capture.swift -o $(WORK)/capture
	$(WORK)/capture
	for s in 16 32 128 256 512; do for m in 1 2; do suffix=""; if [[ $$m == 2 ]]; then suffix="@2x"; fi; sips -z $$((s*m)) $$((s*m)) assets/Icon.png --out $(WORK)/Crew.iconset/icon_$${s}x$${s}$${suffix}.png >/dev/null; done; done
	iconutil -c icns $(WORK)/Crew.iconset -o assets/Crew.icns
package: build
	node tools/standalone.cjs
	codesign --verify --strict "$(APP)"
	ditto -c -k --norsrc --noextattr --keepParent "$(APP)" ../Codex-Crew-macOS-arm64.zip
	mkdir -p "$(STAGE)/Codex-Crew"
	cp -R .github *.md Makefile .gitignore assets docs native tests tools web "$(STAGE)/Codex-Crew/"
	mkdir -p "$(STAGE)/Codex-Crew/windows"
	cp windows/*.cjs windows/*.md windows/package*.json windows/.gitignore "$(STAGE)/Codex-Crew/windows/"
	ditto -c -k --norsrc --noextattr --keepParent "$(STAGE)/Codex-Crew" ../Codex-Crew-source.zip
ui:
	bash tests/ui.sh
	bash tests/overlay.sh
test:
	bash tests/run.sh
