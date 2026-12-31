Noctis OS — Linux machine additions

Added Arch Linux 32 (i686) to the Machines library. It downloads the Arch Linux 32 installer image on first boot and caches it on the device. The selected image is an older 32-bit Arch Linux build because the bundled v86 emulator does not implement x86-64 CPU extensions.

Added a Fedora Linux boot entry that accepts a user-selected compatible 32-bit Fedora ISO or disk image. A modern x86_64 Fedora image will not boot in this emulator; this entry intentionally does not pretend that a 64-bit Fedora image is compatible.

Existing machine list, custom disk-image boot flow, Manga app, Games app, and original Noctis OS files are retained.

Validation: JavaScript syntax checks are run on the modified VM script. Live boot/download testing is not available in this environment.
