package com.contester.user;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    @Query("select u from User u where lower(u.username) = lower(?1)")
    Optional<User> findByUsernameIgnoreCase(String username);

    boolean existsByEmail(String email);

    @Query("select count(u) > 0 from User u where lower(u.username) = lower(?1)")
    boolean existsByUsernameIgnoreCase(String username);
}
