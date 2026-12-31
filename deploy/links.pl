#!/usr/bin/perl
# Automatic links. Point any name at this server and its first visit gets an HTTPS certificate.
# Caddy asks here before requesting one: 200 means yes, 403 means no. The answer is yes only when the name
# really points at this server, and only for so many new names a day, so strangers can't use up the
# certificates Let's Encrypt allows.
use strict;
use warnings;
use IO::Socket::INET;
use Socket qw(getaddrinfo getnameinfo AF_INET SOCK_STREAM NI_NUMERICHOST NIx_NOSERV);

my $ip = $ENV{NOCTIS_IP} or die "NOCTIS_IP is not set\n";
my $file = ($ENV{STATE_DIRECTORY} || '.') . '/names.txt';       # one "name time" per line
my $perday = $ENV{NOCTIS_LINKS_PER_DAY} || 40;
my %known;
if (open my $f, '<', $file) { while (<$f>) { $known{$1} = $2 if /^(\S+) (\d+)$/ } }

sub check {
    my ($name) = @_;
    return 'not a domain name' if length $name > 253 || $name =~ /^[\d.]+$/
        || $name !~ /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/;
    my ($err, @found) = getaddrinfo($name, '', { family => AF_INET, socktype => SOCK_STREAM });
    my %at = map { ((getnameinfo($_->{addr}, NI_NUMERICHOST, NIx_NOSERV))[1] || '?') => 1 } @found;
    return 'has no address yet' unless %at;
    return 'points at ' . join(', ', sort keys %at) if keys %at > 1 || !$at{$ip};
    return '' if $known{$name};
    return "already $perday new names today" if (grep { $_ > time - 86400 } values %known) >= $perday;
    $known{$name} = time;
    if (open my $f, '>>', $file) { print $f "$name $known{$name}\n"; close $f }
    return '';
}

my $server = IO::Socket::INET->new(LocalAddr => '127.0.0.1', LocalPort => $ENV{NOCTIS_LINKS_PORT} || 9180, Listen => 64, ReuseAddr => 1)
    or die "Can't listen: $@\n";
$| = 1;
$SIG{PIPE} = 'IGNORE';
while (1) {
    my $c = $server->accept or next;
    my $line = eval { local $SIG{ALRM} = sub { die }; alarm 3; my $l = <$c>; alarm 0; $l } // '';
    alarm 0;
    my ($name) = $line =~ m{^GET /\S*[?&]domain=([A-Za-z0-9.-]+)[& ]};
    $name = lc($name // '');
    my $no = check($name);
    print $no ? "no   " . ($name || '?') . ": $no\n" : "yes  $name\n";
    print $c 'HTTP/1.1 ' . ($no ? '403 Forbidden' : '200 OK') . "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
    close $c;
}
